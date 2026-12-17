import { TAG_CATS, TAG_DOGS, TAG_GENERIC, isGenericCharacterId, TAG_COLORS, type TagCharacterId } from "./tag-face";

export type TagChoice = { name: string; character: TagCharacterId; color: string };
export const publicPets = [...TAG_DOGS, ...TAG_CATS, ...TAG_GENERIC];
export const publicColors = [
  ...TAG_COLORS.filter(c => c.id !== "mix"),
  ...[
    ["#ffffff", "Blanco"], ["#dd3149", "Rojo"], ["#ffc543", "Amarillo"],
    ["#7adbd0", "Menta"], ["#a9d9ff", "Celeste"], ["#c8b7fa", "Lila"],
    ["#ffbace", "Rosa pastel"], ["#ffe6c6", "Durazno"],
  ].map(([id, label]) => ({ id, label, value: id })),
];
export const lime = { id: "#b9ed50", value: "#b9ed50", label: "Verde lima" };
export function colorLabel(id: string) {
  if (id.toLowerCase() === lime.id) return lime.label;
  if (id === "rainbow-v") return "Arcoíris vertical";
  return publicColors.find(c => c.id === id)?.label ?? id.toUpperCase();
}

const route = "/mascotas/personalizar#";

export function choiceUrl(origin: string, choice: TagChoice, photo = false) {
  const params = new URLSearchParams({ v: "4", mascota: choice.character, color: choice.color, nombre: choice.name.trim() });
  if (photo) params.set("foto", "1");
  return origin + route + params.toString();
}

// Solo se aceptan opciones públicas, nunca SVG, QR ni datos de activación.
export function readChoice(text: string): (TagChoice & { photo: boolean }) | undefined {
  const start = text.indexOf(route);
  if (start < 0 || text.length > 3000) return;
  const params = new URLSearchParams(text.slice(start + route.length).split(/\s/)[0]);
  const photo = params.get("foto") === "1";
  const name = params.get("nombre")?.trim() ?? "";
  const pet = publicPets.find(p => p.id === params.get("mascota"));
  const color = params.get("color") ?? "";
  if (!publicColors.some(c => c.id === color) && !/^#[0-9a-f]{6}$/i.test(color)) return;
  if (params.get("v") !== "4" || !pet || (photo && !name) || (name && isGenericCharacterId(pet.id)) || name.length > 14 || /[\p{C}\u2028\u2029]/u.test(name)) return;
  return { name, character: pet.id, color, photo };
}
