import "server-only";

// Cotizador de Andreani con la cuenta PyME de BIONFC. Es la misma API que usa el plugin oficial
// de Andreani para WooCommerce: la credencial se genera en pymes.andreani.com → Integraciones →
// WooCommerce y va en ANDREANI_CREDENTIAL (nunca en el navegador). Solo cotiza: los envíos y las
// etiquetas se siguen haciendo a mano en la web de Andreani.
const BASE = "https://woocommerce-api-acom.andreani.com";

// La bolsita con la chapita (ver docs/CHAPITAS.md). Andreani usa cm y gramos.
const PACKAGE = { width: 12, height: 8, depth: 1, grams: 50 };

export type ShippingRate = { code: string; label: string; total: number };

let session: { token: string; until: number } | null = null;
let loginFailedUntil = 0;
const cache = new Map<string, { rates: ShippingRate[]; until: number }>();

export function normalizePostcode(value: string): string | null {
  const digits = value.toUpperCase().replace(/^[A-Z]/, "").match(/\d{4}/);
  return digits ? digits[0] : null;
}

async function token(force = false): Promise<string> {
  const credential = process.env.ANDREANI_CREDENTIAL;
  if (!credential) throw new Error("Falta ANDREANI_CREDENTIAL");
  if (!force && session && session.until > Date.now()) return session.token;
  if (Date.now() < loginFailedUntil) throw new Error("Login de Andreani en pausa");
  const response = await fetch(BASE + "/api/v1/Login", {
    method: "POST", headers: { Authorization: credential, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10_000), cache: "no-store",
  });
  const data = await response.json().catch(() => null);
  const accessToken = data?.response?.accessToken;
  if (!response.ok || typeof accessToken !== "string") {
    loginFailedUntil = Date.now() + 2 * 60_000;
    throw new Error("Andreani no aceptó la credencial (" + response.status + ")");
  }
  session = { token: accessToken, until: Date.now() + 30 * 60_000 };
  return accessToken;
}

const label = (code: string, name?: unknown) => {
  if (code === "sucursal") return "Retiro en sucursal Andreani";
  if (code === "estándar" || code === "estandar") return "Envío a domicilio";
  return typeof name === "string" && name.trim() ? name.trim() : "Andreani (" + code + ")";
};

export async function quoteShipping(postcode: string, price: number): Promise<ShippingRate[]> {
  const key = postcode + "/" + price;
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.rates;
  const body = JSON.stringify({
    postal_code_origin: process.env.ANDREANI_ORIGIN_CP || "5000",
    postal_code_destination: postcode,
    products: [{ quantity: 1, price, dimensions: PACKAGE }],
    force_bigger: false,
  });
  const ask = async (retry: boolean): Promise<ShippingRate[]> => {
    const response = await fetch(BASE + "/api/v1/Pyme/rates", {
      method: "POST", headers: { "X-Auth-Token": await token(retry), "Content-Type": "application/json" },
      body, signal: AbortSignal.timeout(10_000), cache: "no-store",
    });
    if ((response.status === 401 || response.status === 403) && !retry) return ask(true);
    const data = await response.json().catch(() => null);
    const list = data?.response?.rates;
    if (!response.ok || !Array.isArray(list)) throw new Error("Andreani no cotizó (" + response.status + ")");
    const seen = new Set<string>();
    return list.flatMap((rate: { code?: unknown; name?: unknown; total?: unknown }) => {
      const code = String(rate.code ?? ""), total = Number(rate.total);
      if (!code || seen.has(code) || !Number.isFinite(total) || code === "bigger" || code === "llega hoy") return [];
      seen.add(code);
      return [{ code, label: label(code, rate.name), total: Math.ceil(total) }];
    }).sort((a: ShippingRate, b: ShippingRate) => a.total - b.total);
  };
  const rates = await ask(false);
  cache.set(key, { rates, until: Date.now() + 15 * 60_000 });
  return rates;
}
