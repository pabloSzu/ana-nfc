import { shortTagCode, normalizeCode } from "@/lib/pet-tags";
import { isGenericCharacterId, tagCharacterFor, TAG_CHARACTERS, type TagPrint, type TagCharacterChoice } from "../[id]/imprimir/tag-face";
import { versionForBatch } from "../[id]/imprimir/custom-art";
import { publicPets, colorLabel } from "../[id]/imprimir/tag-choice";

export type Review = { quality: "pending" | "good" | "bad"; sale: "free" | "reserved" | "sold"; ref: string };
export function design(print: TagPrint, number: number, setup: Record<string, unknown>) {
  const i = number - 1;
  const character = print.character && (!print.name || !isGenericCharacterId(print.character))
    ? print.character : tagCharacterFor((setup.tagCharacter || "mix") as TagCharacterChoice, i);
  const color = print.color || (typeof setup.qrColor === "string" && setup.qrColor !== "mix"
    ? setup.qrColor : ["blue","violet","pink","orange","green"][i%5]);
  const version = versionForBatch(setup);
  return { character, color, version, titled: version >= 5 && setup.tagFront === "titled", print };
}
export type Unit = ReturnType<typeof design> & Review & {
  id: string; batch: string; lot: string; number: number; code: string; revision: number; reseller: boolean;
};
export const label = (u: Unit) => u.print.art ? "Personalizada" : TAG_CHARACTERS.find(c => c.id === u.character)?.label;
export function available(u: ReturnType<typeof design> & Review & { reseller: boolean }) {
  return !u.reseller && u.quality === "good" && u.sale === "free" && !u.ref &&
    !u.print.art && !u.print.name && publicPets.some(c => c.id === u.character);
}
// Se venden como diseño listo todas las de catálogo, de cualquier lote o versión del frente: la
// tienda muestra cada una tal cual es (con o sin "CHAPITA INTELIGENTE"). Solo quedan afuera las de
// frente editado a mano.
export function matchesCatalog(u: ReturnType<typeof design>) {
  return !u.print.front;
}
export function findUnits(rows: Unit[], input: string, scan = false) {
  const text = input.trim();
  try {
    const url = new URL(text);
    const path = url.pathname.toLowerCase().replace(/\/$/, "");
    if (path === "/activar") return rows.filter(u => u.code && normalizeCode(u.code) === normalizeCode(url.searchParams.get("c") || ""));
    return rows.filter(u => path === "/q/" + shortTagCode(u.id) || path === "/go/" + u.id);
  } catch {
    const key = normalizeCode(text);
    const exact = rows.filter(u => (u.code && normalizeCode(u.code) === key) || shortTagCode(u.id) === key.toLowerCase() || u.id === text.toLowerCase());
    if (scan || exact.length) return exact;
    return rows.filter(u => (/^#?\d+$/.test(text) && u.number === Number(text.replace("#",""))) ||
      [label(u), u.print.name, u.ref, colorLabel(u.color), u.lot].some(s => s?.toLowerCase().includes(text.toLowerCase())));
  }
}
