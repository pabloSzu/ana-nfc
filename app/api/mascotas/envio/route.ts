import { allow, clientIp } from "@/lib/supabase/admin";
import { normalizePostcode, quoteShipping } from "@/lib/andreani";
import { petOffers } from "@/lib/pet-offer";

const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Cotiza el envío de una chapita por Andreani para el código postal que escribe la persona.
// Si algo falla, el personalizador muestra "te lo cotizamos por WhatsApp": nunca frena un pedido.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const postcode = normalizePostcode(params.get("cp") ?? "");
  if (!postcode) return reply({ error: "Escribí un código postal de 4 números." }, 400);
  if (!process.env.ANDREANI_CREDENTIAL) return reply({ rates: [] });
  if (!(await allow("envio:" + (await clientIp()), 60, 3600))) return reply({ rates: [] });
  const price = params.get("tipo") === "custom" ? petOffers.custom.price : petOffers.catalog.price;
  try {
    return reply({ postcode, rates: await quoteShipping(postcode, price) });
  } catch (error) {
    console.error("envio: Andreani falló", error instanceof Error ? error.message : error);
    return reply({ rates: [] });
  }
}
