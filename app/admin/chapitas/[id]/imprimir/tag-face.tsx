// Las dos caras de la chapita física. El frente es visual y puede llevar un nombre; el dorso
// conserva el diseño original con el enlace público permanente, NFC e instrucciones. El código privado de activación nunca
// aparece acá: va únicamente en la tarjeta del paquete.
// Los colores lisos son lo bastante oscuros para que el texto blanco chico se lea impreso
// (contraste de 4,5:1 o más) y van sin borde. En los arcoíris, las letras llevan borde oscuro (EDGE).
import { behindPlate, catalogFrame, catalogPawOffset, namedCatalogPath, FRONT_VERSION, type BatchFront, type FrontVersion, drawingBounds, cleanArt, cleanFront, center, pawMode, type FrontEdit, type CustomArt } from "./custom-art";
import { CustomDrawing, Paws } from "./custom-drawing";
import { memo } from "react";
import type { DesignId } from "./card-designs";

export const TAG_COLORS = [
  { id: "mix", label: "Mezcla de colores", value: "conic-gradient(#1673b8, #6a45e0, #c93a62, #c4501a, #2a7f36, #1673b8)" },
  { id: "rainbow", label: "Arcoíris", value: "linear-gradient(135deg, #ff4f6d, #ff9a3c, #ffd23f, #3ecf8e, #3aa0ff, #8a5cf7)" },
  { id: "rainbow-v", label: "Arcoíris vertical", value: "linear-gradient(180deg, #ff1f3d, #ff7a00, #ffd000, #19c35a, #1f8bff, #6a3cff, #9b2cff)" },
  { id: "blue", label: "Azul BIONFC", value: "#1673b8" },
  { id: "violet", label: "Violeta", value: "#6a45e0" },
  { id: "pink", label: "Rosa", value: "#c93a62" },
  { id: "orange", label: "Naranja", value: "#c4501a" },
  { id: "green", label: "Verde", value: "#2a7f36" },
  { id: "black", label: "Negro", value: "#000000" },
];

export const TAG_CHARACTERS = [
  { id: "golden", label: "Golden", src: "/pet-tags/characters/golden.png", faceSrc: "/pet-tags/faces/golden.png" },
  { id: "dachshund", label: "Salchicha", src: "/pet-tags/characters/dachshund.png", faceSrc: "/pet-tags/faces/dachshund.png" },
  { id: "french-bulldog", label: "Bulldog francés", src: "/pet-tags/characters/french-bulldog.png", faceSrc: "/pet-tags/faces/french-bulldog.png" },
  { id: "poodle", label: "Caniche", src: "/pet-tags/characters/poodle.png", faceSrc: "/pet-tags/faces/poodle.png", family: "poodle", coat: "Blanco" },
  { id: "poodle-black", label: "Caniche negro", src: "/pet-tags/characters/poodle-black.png", faceSrc: "/pet-tags/faces/poodle-black.png", family: "poodle", coat: "Negro" },
  { id: "poodle-apricot", label: "Caniche apricot", src: "/pet-tags/characters/poodle-apricot.png", faceSrc: "/pet-tags/faces/poodle-apricot.png", family: "poodle", coat: "Apricot" },
  { id: "husky", label: "Husky", src: "/pet-tags/characters/husky.png", faceSrc: "/pet-tags/faces/husky.png" },
  { id: "corgi", label: "Corgi", src: "/pet-tags/characters/corgi.png", faceSrc: "/pet-tags/faces/corgi.png" },
  { id: "dalmatian", label: "Dálmata", src: "/pet-tags/characters/dalmatian.png", faceSrc: "/pet-tags/faces/dalmatian.png" },
  { id: "rottweiler", label: "Rottweiler", src: "/pet-tags/characters/rottweiler.png", faceSrc: "/pet-tags/faces/rottweiler.png" },
  { id: "beagle", label: "Beagle", src: "/pet-tags/characters/beagle.png", faceSrc: "/pet-tags/faces/beagle.png" },
  { id: "schnauzer", label: "Schnauzer", src: "/pet-tags/characters/schnauzer.png", faceSrc: "/pet-tags/faces/schnauzer.png" },
  { id: "maltese", label: "Maltés", src: "/pet-tags/characters/maltese.png", faceSrc: "/pet-tags/faces/maltese.png" },
  { id: "miniature-pinscher", label: "Pinscher", src: "/pet-tags/characters/miniature-pinscher.png", faceSrc: "/pet-tags/faces/miniature-pinscher.png" },
  { id: "yorkshire-terrier", label: "Yorkshire", src: "/pet-tags/characters/yorkshire-terrier.png", faceSrc: "/pet-tags/faces/yorkshire-terrier.png" },
  { id: "boston-terrier", label: "Boston terrier", src: "/pet-tags/characters/boston-terrier.png", faceSrc: "/pet-tags/faces/boston-terrier.png" },
  { id: "pomeranian", label: "Pomerania", src: "/pet-tags/characters/pomeranian.png", faceSrc: "/pet-tags/faces/pomeranian.png" },
  { id: "australian-shepherd", label: "Pastor australiano", src: "/pet-tags/characters/australian-shepherd.png", faceSrc: "/pet-tags/faces/australian-shepherd.png" },
  { id: "labrador-yellow", label: "Labrador", src: "/pet-tags/characters/labrador-yellow.png", faceSrc: "/pet-tags/faces/labrador-yellow.png", family: "labrador", coat: "Amarillo" },
  { id: "labrador-black", label: "Labrador negro", src: "/pet-tags/characters/labrador-black.png", faceSrc: "/pet-tags/faces/labrador-black.png", family: "labrador", coat: "Negro" },
  { id: "labrador-chocolate", label: "Labrador chocolate", src: "/pet-tags/characters/labrador-chocolate.png", faceSrc: "/pet-tags/faces/labrador-chocolate.png", family: "labrador", coat: "Chocolate" },
  { id: "german-shepherd", label: "Pastor alemán", src: "/pet-tags/characters/german-shepherd.png", faceSrc: "/pet-tags/faces/german-shepherd.png" },
  { id: "chihuahua-beige", label: "Chihuahua beige", src: "/pet-tags/characters/chihuahua-beige.png", faceSrc: "/pet-tags/faces/chihuahua-beige.png" },
  { id: "boxer", label: "Boxer", src: "/pet-tags/characters/boxer.png", faceSrc: "/pet-tags/faces/boxer.png" },
  { id: "american-staffordshire", label: "Pitbull / Amstaff", src: "/pet-tags/characters/american-staffordshire.png", faceSrc: "/pet-tags/faces/american-staffordshire.png" },
  { id: "shih-tzu", label: "Shih Tzu", src: "/pet-tags/characters/shih-tzu.png", faceSrc: "/pet-tags/faces/shih-tzu.png" },
  { id: "mixed-short-coat", label: "Mestizo de pelo corto", src: "/pet-tags/characters/mixed-short-coat.png", faceSrc: "/pet-tags/faces/mixed-short-coat.png" },
  { id: "pug-fawn", label: "Pug beige", src: "/pet-tags/characters/pug-fawn.png", faceSrc: "/pet-tags/faces/pug-fawn.png" },
  { id: "terrier-beige", label: "Terrier beige", src: "/pet-tags/characters/terrier-beige.png", faceSrc: "/pet-tags/faces/terrier-beige.png", custom: true },
  { id: "mixed-gray-tan", label: "Mestizo gris y beige", src: "/pet-tags/characters/mixed-gray-tan.png", faceSrc: "/pet-tags/faces/mixed-gray-tan.png", custom: true },
  { id: "joaquin-beagle-puppy", label: "Beagle cachorro (Joaquín)", src: "/pet-tags/characters/joaquin-beagle-puppy.png", faceSrc: "/pet-tags/faces/joaquin-beagle-puppy.png", custom: true },
  { id: "hija-calico-longhair-cat", label: "Calicó pelo largo (Hija)", src: "/pet-tags/characters/hija-calico-longhair-cat.png", faceSrc: "/pet-tags/faces/hija-calico-longhair-cat.png", custom: true },
  { id: "jazmin-calico-gray-cat", label: "Calicó gris (Jazmín)", src: "/pet-tags/characters/jazmin-calico-gray-cat.png", faceSrc: "/pet-tags/faces/jazmin-calico-gray-cat.png", custom: true },
  { id: "generic-dog-front", label: "Perrito clásico", src: "/pet-tags/generic-v2/dog-front.png", faceSrc: "/pet-tags/generic-v2/dog-front.png", generic: "dog" },
  { id: "generic-dog-profile", label: "Perrito de perfil", src: "/pet-tags/generic-v2/dog-profile.png", faceSrc: "/pet-tags/generic-v2/dog-profile.png", generic: "dog" },
  { id: "generic-dog-symbol", label: "Perrito simple", src: "/pet-tags/generic-v2/dog-symbol.png", faceSrc: "/pet-tags/generic-v2/dog-symbol.png", generic: "dog" },
  { id: "generic-cat-front", label: "Gatito clásico", src: "/pet-tags/generic-v2/cat-front.png", faceSrc: "/pet-tags/generic-v2/cat-front.png", generic: "cat" },
  { id: "generic-cat-profile", label: "Gatito de perfil", src: "/pet-tags/generic-v2/cat-profile.png", faceSrc: "/pet-tags/generic-v2/cat-profile.png", generic: "cat" },
  { id: "generic-cat-curled", label: "Gatito acurrucado", src: "/pet-tags/generic-v2/cat-curled.png", faceSrc: "/pet-tags/generic-v2/cat-curled.png", generic: "cat" },
  { id: "generic-paw", label: "Patita", src: "/pet-tags/generic-v2/paw.png", faceSrc: "/pet-tags/generic-v2/paw.png", generic: "symbol" },
  { id: "generic-heart-paw", label: "Corazón con patita", src: "/pet-tags/generic-v2/heart-paw.png", faceSrc: "/pet-tags/generic-v2/heart-paw.png", generic: "symbol" },
  { id: "generic-paw-trail", label: "Caminito de huellas", src: "/pet-tags/generic-v2/paw-trail.png", faceSrc: "/pet-tags/generic-v2/paw-trail.png", generic: "symbol" },
  { id: "tabby-cat", label: "Gato atigrado", src: "/pet-tags/characters/tabby-cat.png", faceSrc: "/pet-tags/faces/tabby-cat.png" },
  { id: "black-cat", label: "Gato negro", src: "/pet-tags/characters/black-cat.png", faceSrc: "/pet-tags/faces/black-cat.png" },
  { id: "white-persian-cat", label: "Persa blanco", src: "/pet-tags/characters/white-persian-cat.png", faceSrc: "/pet-tags/faces/white-persian-cat.png" },
  { id: "siamese-cat", label: "Siamés", src: "/pet-tags/characters/siamese-cat.png", faceSrc: "/pet-tags/faces/siamese-cat.png" },
  { id: "orange-tabby-cat", label: "Atigrado naranja", src: "/pet-tags/characters/orange-tabby-cat.png", faceSrc: "/pet-tags/faces/orange-tabby-cat.png" },
  { id: "british-shorthair-cat", label: "British gris", src: "/pet-tags/characters/british-shorthair-cat.png", faceSrc: "/pet-tags/faces/british-shorthair-cat.png" },
  { id: "maine-coon-cat", label: "Maine Coon", src: "/pet-tags/characters/maine-coon-cat.png", faceSrc: "/pet-tags/faces/maine-coon-cat.png" },
  { id: "calico-cat", label: "Calicó", src: "/pet-tags/characters/calico-cat.png", faceSrc: "/pet-tags/faces/calico-cat.png" },
  { id: "sphynx-cat", label: "Sphynx", src: "/pet-tags/characters/sphynx-cat.png", faceSrc: "/pet-tags/faces/sphynx-cat.png" },
  { id: "white-longhair-cat", label: "Blanco de pelo largo", src: "/pet-tags/characters/white-longhair-cat.png", faceSrc: "/pet-tags/faces/white-longhair-cat.png" },
  { id: "tuxedo-cat", label: "Tuxedo", src: "/pet-tags/characters/tuxedo-cat.png", faceSrc: "/pet-tags/faces/tuxedo-cat.png" },
  { id: "cream-fold-cat", label: "Fold crema", src: "/pet-tags/characters/cream-fold-cat.png", faceSrc: "/pet-tags/faces/cream-fold-cat.png" },
  { id: "longhair-tabby-cat", label: "Atigrado de pelo largo", src: "/pet-tags/characters/longhair-tabby-cat.png", faceSrc: "/pet-tags/faces/longhair-tabby-cat.png" },
  { id: "himalayan-cat", label: "Himalayo", src: "/pet-tags/characters/himalayan-cat.png", faceSrc: "/pet-tags/faces/himalayan-cat.png" },
  { id: "silver-tabby-cat", label: "Atigrado plateado", src: "/pet-tags/characters/silver-tabby-cat.png", faceSrc: "/pet-tags/faces/silver-tabby-cat.png" },
  { id: "white-odd-eyed-cat", label: "Blanco ojos distintos", src: "/pet-tags/characters/white-odd-eyed-cat.png", faceSrc: "/pet-tags/faces/white-odd-eyed-cat.png" },
  { id: "black-persian-cat", label: "Persa negro", src: "/pet-tags/characters/black-persian-cat.png", faceSrc: "/pet-tags/faces/black-persian-cat.png" },
  { id: "bengal-cat", label: "Bengal", src: "/pet-tags/characters/bengal-cat.png", faceSrc: "/pet-tags/faces/bengal-cat.png" },
  { id: "ragdoll-cat", label: "Ragdoll", src: "/pet-tags/characters/ragdoll-cat.png", faceSrc: "/pet-tags/faces/ragdoll-cat.png" },
  { id: "russian-blue-cat", label: "Azul ruso", src: "/pet-tags/characters/russian-blue-cat.png", faceSrc: "/pet-tags/faces/russian-blue-cat.png" },
] as const;

export type TagCharacterId = (typeof TAG_CHARACTERS)[number]["id"];
// Color del pecho bajo el mentón. El resto del catálogo tiene pelaje claro.
const chestColors: Partial<Record<TagCharacterId, string>> = {
  poodle: "#f5e6d4", "poodle-apricot": "#da914f", "poodle-black": "#242122",
  "black-cat": "#29262a", "black-persian-cat": "#28272b", "jazmin-calico-gray-cat": "#e4cdc0",
  "joaquin-beagle-puppy": "#f8e4d4", "pug-fawn": "#d2a46f", golden: "#f8c688",
  "labrador-black": "#242326", "labrador-chocolate": "#66412f", "labrador-yellow": "#edc18a",
  rottweiler: "#282325", "miniature-pinscher": "#302723", dachshund: "#674233",
  "french-bulldog": "#51453e", "russian-blue-cat": "#66646a", "british-shorthair-cat": "#86838a",
  "siamese-cat": "#8d6c59", "himalayan-cat": "#937567", "sphynx-cat": "#e0a693",
  "german-shepherd": "#e8b473", "yorkshire-terrier": "#dda066", "bengal-cat": "#edbe91",
};
export type TagCharacterChoice = TagCharacterId | "mix" | "mix-dogs" | "mix-cats";
export type TagCharacter = (typeof TAG_CHARACTERS)[number];
export const isCat = (id: string) => id.endsWith("cat") || id.startsWith("generic-cat-");
// Personalizados: animales hechos a pedido (custom: true). Van en su propia pestaña y no entran en
// la mezcla automática del lote.
export const isCustom = (character: TagCharacter) => "custom" in character && character.custom;
export const isGeneric = (character: TagCharacter) => "generic" in character && character.generic;
export const TAG_CUSTOM: TagCharacter[] = TAG_CHARACTERS.filter(isCustom);
export const TAG_GENERIC: TagCharacter[] = TAG_CHARACTERS.filter(isGeneric);
export const TAG_DOGS: TagCharacter[] = TAG_CHARACTERS.filter((character) => !isCat(character.id) && !isCustom(character) && !isGeneric(character));
export const TAG_CATS: TagCharacter[] = TAG_CHARACTERS.filter((character) => isCat(character.id) && !isCustom(character) && !isGeneric(character));
export const isGenericCharacterId = (id: string) => TAG_GENERIC.some((character) => character.id === id);
// Para la mezcla automática: perro, gato, perro, gato… (en orden de la lista, una raza distinta cada vez).
const MIXED = Array.from({ length: Math.max(TAG_DOGS.length, TAG_CATS.length) * 2 }, (_, index) => {
  const list = index % 2 ? TAG_CATS : TAG_DOGS;
  return list[Math.floor(index / 2) % list.length].id;
});
export const tagCharacterFor = (choice: TagCharacterChoice, index: number): TagCharacterId =>
  choice === "mix" ? MIXED[index % MIXED.length]
    : choice === "mix-dogs" ? TAG_DOGS[index % TAG_DOGS.length].id
    : choice === "mix-cats" ? TAG_CATS[index % TAG_CATS.length].id
    : choice;

// Lo que se eligió para imprimir cada unidad (nombre, animal y color). Se guarda en la chapita
// (button_style.print, ver actions.ts) para no depender del navegador. Vacío = automático.
export type TagPrint = { front?: FrontEdit; art?: CustomArt; name?: string; character?: TagCharacterId; color?: string; card?: DesignId };
// Estilos de tarjeta válidos (los de card-designs.tsx; acá en texto porque esto también corre en el servidor).
const CARD_STYLES: readonly string[] = ["playful", "night", "rainbow", "paws", "kitty"];

export function cleanTagPrint(value: unknown): TagPrint {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const name = typeof raw.name === "string" ? raw.name.trim().slice(0, 14) : "";
  const character = TAG_CHARACTERS.find((item) => item.id === raw.character)?.id;
  const color = typeof raw.color === "string" && (/^#[0-9a-f]{6}$/i.test(raw.color) || TAG_COLORS.some((item) => item.id === raw.color && item.id !== "mix")) ? raw.color : "";
  const card = typeof raw.card === "string" && CARD_STYLES.includes(raw.card) ? raw.card as DesignId : undefined;
  const front = cleanFront(raw.front);
  const art = cleanArt(raw.art);
  return { ...(front ? { front } : {}), ...(art ? { art } : {}), ...(name ? { name } : {}), ...(character ? { character } : {}), ...(color ? { color } : {}), ...(card ? { card } : {}) };
}

// El agujero (opcional): un puntito que marca el centro, en el mismo lugar en las dos caras, para
// perforar y para que frente y dorso queden alineados al pegarlos. Se imprime.
// Centro del agujero para el aro: lo más arriba que deja material firme alrededor.
const HOLE = { cx: 50, cy: 8 };
const HoleMark = () => <circle cx={HOLE.cx} cy={HOLE.cy} r=".9" fill="#fff" stroke="#00000059" strokeWidth=".3" />;

export type TagBackStyle = "classic" | "v2" | "v3" | "v4" | "cat" | "dog" | "paws";
export type TagBackChoice = TagBackStyle | "mix";
export type VectorQr = { modules: number; path: string };
export const TAG_BACK_STYLES: { id: TagBackChoice; label: string }[] = [
  { id: "mix", label: "Mezcla" },
  { id: "classic", label: "Clásico" },
  { id: "cat", label: "Gatito" },
  { id: "dog", label: "Perrito" },
  { id: "paws", label: "Patitas" },
];
export const tagBackStyleFor = (choice: TagBackChoice, index: number): TagBackStyle =>
  choice === "mix" ? (["cat", "dog", "paws", "classic"] as TagBackStyle[])[index % 4] : choice;

const RAINBOWS: Record<string, { stops: string[]; vertical: boolean }> = {
  rainbow: { stops: ["#ff4f6d", "#ff9a3c", "#ffd23f", "#3ecf8e", "#3aa0ff", "#8a5cf7"], vertical: false },
  "rainbow-v": { stops: ["#ff1f3d", "#ff7a00", "#ffd000", "#19c35a", "#1f8bff", "#6a3cff", "#9b2cff"], vertical: true },
};

function Background({ id, color, diameter }: { id: string; color: string; diameter: number }) {
  const rainbow = RAINBOWS[color];
  const solid = color.startsWith("#") ? color : (TAG_COLORS.find((item) => item.id === color) || TAG_COLORS[2]).value;
  // Un milímetro real de sangrado alrededor del diámetro final. El SVG permite que este círculo
  // salga del viewBox; el contorno de corte sigue siendo exactamente el círculo de 100 unidades.
  const bleed = 100 / diameter;
  return <>
    {rainbow && <defs><linearGradient id={id} x1="0" y1="0" x2={rainbow.vertical ? "0" : "1"} y2="1">{rainbow.stops.map((stop, index) => <stop key={stop} offset={`${(index / (rainbow.stops.length - 1)) * 100}%`} stopColor={stop} />)}</linearGradient></defs>}
    <circle cx="50" cy="50" r={50 + bleed} fill={rainbow ? `url(#${id})` : solid} />
  </>;
}

// El nombre va en mayúsculas, en Poppins 800. Ancho de cada letra medido en esa letra (en "em");
// así el tamaño se calcula de verdad y el nombre nunca se sale de la placa.
const LETTER_WIDTHS: Record<string, number> = {
  A: .76, B: .67, C: .76, D: .74, E: .55, F: .56, G: .76, H: .74, I: .31, J: .58, K: .73, L: .49, M: .94, N: .77, Ñ: .77, O: .79, P: .64, Q: .79,
  R: .66, S: .62, T: .6, U: .71, V: .75, W: 1.08, X: .74, Y: .7, Z: .61, Á: .76, É: .55, Í: .31, Ó: .79, Ú: .71, Ü: .71,
  0: .66, 1: .39, 2: .57, 3: .61, 4: .69, 5: .66, 6: .64, 7: .52, 8: .65, 9: .61, " ": .26, ".": .3, "-": .58, "'": .24, "&": .81,
};
const NAME_MAX_WIDTH = 50;
const NAME_MAX_SIZE = 9.5;
const NAME_MIN_SIZE = 5.8;
export const tagNameText = (name: string) => name.trim().slice(0, 14).toLocaleUpperCase("es-AR");
const nameWidth = (name: string) => [...name].reduce((sum, letter) => sum + (LETTER_WIDTHS[letter] ?? .8), 0);
const nameSize = (name: string) => Math.max(NAME_MIN_SIZE, Math.min(NAME_MAX_SIZE, NAME_MAX_WIDTH / nameWidth(name)));
const PAW = "M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z";

function Paw({ x, y, size, rotate }: { x: number; y: number; size: number; rotate: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${size / 24}) translate(-12 -12)`} fill="#fff" fillOpacity=".38">
    <path d={PAW} /><circle cx="11" cy="4" r="2" /><circle cx="18" cy="8" r="2" /><circle cx="20" cy="16" r="2" />
  </g>;
}

// Letras blancas con un borde oscuro marcado (mismo tamaño y grosor). Probado simulando una
// impresora común (tinta que se corre, 150 ppp): sobre colores claros y arcoíris, sin borde no se
// leen; con borde, sí. Sobre colores oscuros no cambia nada.
// Fondo claro (un color libre elegido a mano): con letras blancas el contraste quedaría por debajo de
// 3 a 1 (luminancia mayor a 0,30), así que las letras pasan a oscuras con borde blanco (ver
// .ps-tag.is-light en print-studio.css). Los colores fijos y los arcoíris son todos oscuros.
export const isLightTagColor = (color: string) => {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return false;
  const [r, g, b] = [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16) / 255).map((c) => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b > .3;
};
const tagClass = (color: string) => `ps-tag${isLightTagColor(color) ? " is-light" : ""}`;

// QR real en vectores. El margen blanco de un módulo se suma al viewBox y los módulos se
// dibujan como un path con bordes enteros: el navegador conserva líneas nítidas en PDF.
function VectorQrImage({ qr, x, y, size }: { qr: VectorQr; x: number; y: number; size: number }) {
  const margin = 1;
  const total = qr.modules + margin * 2;
  return <svg x={x} y={y} width={size} height={size} viewBox={`0 0 ${total} ${total}`} shapeRendering="crispEdges" aria-hidden="true">
    {/* El blanco lo aporta la caja redondeada de abajo. Otro rectángulo blanco acá dejaría ver
        cuatro esquinas cuadradas al ampliar el diseño. */}
    <path d={qr.path} transform={`translate(${margin} ${margin})`} fill="#1d1410" />
  </svg>;
}

// Al imprimir, los dibujos van en vector (public/pet-tags/vector, sacados de los PNG con el mismo
// nombre): en el PDF salen como curvas, tan nítidos como el QR. En pantalla van los PNG: cada SVG
// pesa ~1 MB y Chrome los procesa en el hilo de la página (con 96 chapitas, ~3,5 s y unas 20
// trabas al abrir). El estudio pasa vectorArt recién al imprimir (print-studio.tsx).
export const vector = (src: string) => src.replace(/^\/pet-tags\//, "/pet-tags/vector/").replace(/\.png$/, ".svg");

const EDGE = { stroke: "#151826", strokeOpacity: .72, strokeLinejoin: "round" as const };
// Solo en los arcoíris: ahí el blanco sobre amarillo o verde claro no se lee sin borde. En los
// colores lisos ya contrasta (4,5:1) y el borde, con letras de ~1,3 mm, las empasta al imprimir.
const edgeFor = (color: string) => color.startsWith("rainbow") ? EDGE : {};
const WAVES = <><path d="M 0,2.3 A 2.2,2.2 0 0 1 0,5.7" /><path d="M 2.2,1.1 A 4,4 0 0 1 2.2,6.9" /><path d="M 4.4,0 A 5.8,5.8 0 0 1 4.4,8" /></>;

export type TagFrontStyle = "classic" | BatchFront | "test1" | "test2" | "test3" | "test4" | "test5";

export { drawingBounds };

function BrandPill({ y = 83.8, small = false }: { y?: number; small?: boolean }) {
  const width = small ? 30 : 42.1;
  const height = small ? 8 : 10.6;
  const x = (100 - width) / 2;
  const fontSize = small ? 5.7 : 7.6;
  return <>
    <rect x={x} y={y - height + 1.8} width={width} height={height} rx={height / 2} fill="#fff" />
    {/* En PDF/Corel los degradados aplicados a glifos pueden convertirse en máscaras defectuosas.
        Dos colores plenos conservan el logo nítido y completamente vectorial. */}
    <text x={small ? 38.6 : 32.55} y={y} fontFamily="Plus Jakarta Sans, Poppins, Arial, sans-serif" fontSize={fontSize} fontWeight="800" letterSpacing="-.25"><tspan fill="#17120f">BIO</tspan><tspan fill="#3350e0">NFC</tspan></text>
    <g transform={`translate(${small ? 59.2 : 62.84} ${y - (small ? 6.1 : 5.94)}) scale(${small ? .55 : .76})`} fill="none" stroke="#6a3fd6" strokeWidth="1.55" strokeLinecap="round">{WAVES}</g>
  </>;
}

// memo: en el estudio hay cientos; así solo se redibuja la que cambió (elegir, colores, recuadro).
// Título en curva del frente "Nuevo": radio de la curva (más grande = más abierta), altura de la
// línea base en el medio, tamaño y espacio entre letras.
const OLD_TITLE = { r: 35, size: 5 };
const TITLE = { r: 36.25, size: 4.6 };

// vectorArt: dibujos en vector (solo al imprimir, ver `vector`).
export const TagFront = memo(function TagFront({ examplePortrait, portraitUrl, frontVersion = FRONT_VERSION, front, custom, id, diameter, color, character, name = "", hole = false, design: fallback = "brand", vectorArt = false }: { examplePortrait?: "rocco" | "jazmin"; portraitUrl?: string; id: string; diameter: number; color: string; character: TagCharacterId; name?: string; hole?: boolean; design?: TagFrontStyle; frontVersion?: FrontVersion; front?: FrontEdit; custom?: CustomArt; vectorArt?: boolean }) {
  // Hasta la versión 4, el estilo se elegía por unidad.
  const design = frontVersion < 5 ? front?.style ?? fallback : fallback;
  const animal = TAG_CHARACTERS.find((item) => item.id === character) || TAG_CHARACTERS[0];
  const art = vectorArt ? vector : (src: string) => src;
  const cleanName = tagNameText(name);
  const size = nameSize(cleanName) * (front?.lettering ?? 100) / 100;
  const contentTransform = diameter < 30 ? "translate(3 3) scale(.94)" : undefined;
  const legacy = frontVersion === 1;
  const bounds = drawingBounds(design, !!cleanName, !!custom, frontVersion);
  const slot = cleanName ? "named" : "stock";
  const frame = custom?.[slot] ?? front?.[slot] ?? (cleanName ? center : catalogFrame(animal.id, design, frontVersion));
  const topPath = `tag-front-top-${id}`;
  const bottomPath = `tag-front-bottom-${id}`;
  const showTitle = design === "titled" || (design === "brand" && frontVersion < 4);
  const title = legacy ? OLD_TITLE : TITLE;
  const arcPath = `tag-front-arc-${id}`;
  const ink = { fill: "#fff", ...edgeFor(color), paintOrder: "stroke" as const, fontFamily: "Poppins, Arial, sans-serif", fontWeight: 800 };
  // Si aun en el tamaño mínimo no entra (nombres muy anchos), se angosta para que quepa justo.
  const squeeze = nameWidth(cleanName) * size > NAME_MAX_WIDTH;
  // El nombre siempre queda arriba. Solo cambia el orden entre dibujo y placa.
  const mode = pawMode(front, custom);
  const paws = mode === "pair" ? front?.pawPair : undefined;
  const behind = examplePortrait === "jazmin" || (!!custom && behindPlate(mode, front, frontVersion));
  // En el catálogo las patas y el mentón vienen juntos. Extendemos la placa
  // hacia arriba sin mover el texto ni reducir el espacio libre para las letras.
  const overlap = !custom && frontVersion >= 3 ? 1.7 : 0;
  const namedArt = art(namedCatalogPath(animal.id, frontVersion));
  const plate = <rect data-name-plate="" x="19" y={bounds.plateY - overlap} width="62" height={(legacy ? 16 : 15.5) + overlap} rx="7.5" fill="#fff" stroke="#171717" strokeWidth="1.1" />;
  return <svg className={tagClass(color)} viewBox="0 0 100 100" width={`${diameter}mm`} height={`${diameter}mm`} overflow="visible" role="img" aria-label={cleanName ? `Frente de la chapita de ${cleanName}` : custom ? "Frente con dibujo propio" : `Frente de chapita con ${animal.label}`}>
    <defs>
      <path id={topPath} d="M 14 38 A 39 39 0 0 1 86 38" />
      <path id={bottomPath} d="M 15 67 A 39 39 0 0 0 85 67" />
      {/* El título sigue el borde y deja libre el punto de perforación. */}
      <path id={arcPath} d={`M ${50 - title.r} 50 A ${title.r} ${title.r} 0 0 1 ${50 + title.r} 50`} />
    </defs>
    <Background id={`tag-front-${id}`} color={color} diameter={diameter} />
    {hole && <HoleMark />}
    <g transform={contentTransform}>
    {design === "classic" && <text x="50" y="18.6" textAnchor="middle" fontSize="4.1" letterSpacing=".2" strokeWidth="1" {...ink}>CHAPITA INTELIGENTE</text>}
    {showTitle && <text fontSize={title.size} letterSpacing={.3} strokeWidth="1" {...ink}><textPath href={`#${arcPath}`} startOffset="50%" textAnchor="middle">CHAPITA INTELIGENTE</textPath></text>}
    {design === "test1" && <text fontSize="5.7" letterSpacing=".45" strokeWidth="1" {...ink}><textPath href={`#${topPath}`} startOffset="50%" textAnchor="middle">CHAPITA INTELIGENTE</textPath></text>}
    {design === "test2" && <>
      <text x="50" y="16.8" textAnchor="middle" fill="#fff" fontFamily="Plus Jakarta Sans, Poppins, Arial, sans-serif" fontSize="8.2" fontWeight="800" letterSpacing="-.25">BIONFC</text>
      <text x="50" y="23.5" textAnchor="middle" fontSize="4.1" letterSpacing=".55" strokeWidth=".8" {...ink}>CHAPITA INTELIGENTE</text>
    </>}
    {design === "test3" && <>
      <rect x="18" y="10.5" width="64" height="12" rx="6" fill="#fff" />
      <circle cx="25.5" cy="16.5" r="3.5" fill="#eaf0ff" />
      <path d="M24.2 16.2A1.5 1.5 0 0 1 24.2 18M26 15.4A2.7 2.7 0 0 1 26 18.8" fill="none" stroke="#465ddd" strokeWidth=".8" strokeLinecap="round" />
      <text x="52.8" y="18.5" textAnchor="middle" fill="#1d2130" fontFamily="Poppins, Arial, sans-serif" fontSize="4.4" fontWeight="800" letterSpacing=".28">CHAPITA INTELIGENTE</text>
    </>}
    {design === "test4" && <text fontSize="7.2" letterSpacing=".35" strokeWidth="1.2" {...ink}><textPath href={`#${topPath}`} startOffset="50%" textAnchor="middle">BIONFC</textPath></text>}
    {design === "test5" && <text x="50" y="18" textAnchor="middle" fill="#fff" fontFamily="Plus Jakarta Sans, Poppins, Arial, sans-serif" fontSize="7.5" fontWeight="800">BIONFC</text>}
    {cleanName ? <>
      {!behind && plate}
      {portraitUrl ? <image href={portraitUrl} x={18} y={18.5} width={64} height={bounds.plateY + 1.3 - 18.5} preserveAspectRatio="xMidYMax meet" /> :
      examplePortrait ? <image href={`/marketing/pets/ejemplo-${examplePortrait}.webp`}
        x={examplePortrait === "rocco" ? 20 : 18} y={examplePortrait === "rocco" ? 18.5 : 20}
        width={examplePortrait === "rocco" ? 60 : 64} height={bounds.plateY + (examplePortrait === "rocco" ? 1.3 - 18.5 : 1 - 20)}
        preserveAspectRatio={examplePortrait === "rocco" ? "none" : "xMidYMax meet"} /> :
      <CustomDrawing titleRadius={!legacy && showTitle ? title.r : undefined} id={id} art={custom} frame={frame} faceOnly={mode !== "original"} chest={overlap ? { color: chestColors[animal.id] ?? "#f8efe4", edge: bounds.plateY - overlap } : undefined} imageY={custom ? 0 : catalogPawOffset(animal.id, bounds.height)} src={namedArt} named bounds={bounds} />}
      {behind && plate}
      {paws && <Paws fine={frontVersion >= 3} pair={paws} offset={frame.x * bounds.width / 100} top={bounds.plateY} />}
      <text x="50" y={bounds.plateY + (legacy ? 9.1 : 8.8) + size * .35} textAnchor="middle" fill="#1d1a18" {...(custom && frontVersion >= 7 ? { stroke: "#fff", strokeWidth: .55, paintOrder: "stroke" as const } : {})} fontFamily="Poppins, Arial, sans-serif" fontSize={size} fontWeight="800" {...(squeeze ? { textLength: NAME_MAX_WIDTH, lengthAdjust: "spacingAndGlyphs" } : {})}>{cleanName}</text>
    </> : <>
      {/* Las de stock usan una ilustración creada como cabeza aislada: no es un recorte del personaje con patas. */}
      <CustomDrawing titleRadius={!legacy && showTitle ? title.r : undefined} id={id} art={custom} frame={frame} src={art(animal.faceSrc)} named={false} bounds={bounds} />
    </>}
    <g transform={bounds.logoShift ? `translate(0 ${bounds.logoShift})` : undefined}>
    {(design === "brand" || design === "titled" || design === "minimal") && <g transform={legacy ? undefined : "translate(50 86.1) scale(.76) translate(-50 -83.3)"}><BrandPill y={86.8} /></g>}
    {design === "test1" && <BrandPill />}
    {design === "test2" && <g transform="translate(38 79)"><rect width="24" height="7" rx="3.5" fill="#ffffffdd" /><text x="12" y="5" textAnchor="middle" fill="#3045a4" fontFamily="Poppins, Arial, sans-serif" fontSize="3.7" fontWeight="800" letterSpacing=".35">CON NFC</text></g>}
    {design === "test3" && <BrandPill small />}
    {design === "test4" && <text fontSize="5" letterSpacing=".55" strokeWidth="1" {...ink}><textPath href={`#${bottomPath}`} startOffset="50%" textAnchor="middle">CHAPITA INTELIGENTE</textPath></text>}
    {design === "test5" && <text x="50" y="85.2" textAnchor="middle" fontSize="4.6" letterSpacing=".65" strokeWidth=".9" {...ink}>INTELIGENTE · NFC</text>}
    {design === "classic" && <>
    {/* Un poco más arriba que antes: "ACERCÁ TU CELU" quedaba fuera del margen de seguridad. */}
    <g transform={legacy ? undefined : "translate(50 79.4) scale(.8) translate(-50 -77.8)"} aria-label="BioNFC · Acercá tu celu" fill="#fff" {...EDGE} paintOrder="stroke">
      <text x="45.8" y="80.5" textAnchor="middle" strokeWidth="1.4" fontFamily="Plus Jakarta Sans, Poppins, Arial, sans-serif" fontSize="7.2" fontWeight="800" letterSpacing="-.25">BIONFC</text>
      <g transform="translate(62.2 74.5) scale(.82)" fill="none" strokeLinecap="round">
        <g strokeWidth="2.4">{WAVES}</g>
        <g stroke="#fff" strokeOpacity="1" strokeWidth="1.2">{WAVES}</g>
      </g>
    </g>
    {/* "ACERCÁ TU CELU" (el texto más chico y la instrucción) en una pastilla blanca con letra
        oscura: se lee aunque la impresora corra la tinta. */}
    <rect x="28" y={legacy ? 82.6 : 83.5} width="44" height="6.4" rx="3.2" fill="#fff" />
    <text x="50" y={legacy ? 87.2 : 88.1} textAnchor="middle" fill="#1d2130" fontFamily="Poppins, Arial, sans-serif" fontSize="4.2" fontWeight="800" letterSpacing=".3">ACERCÁ TU CELU</text>
    </>}
    </g>
    </g>
  </svg>;
});

export const TagBack = memo(function TagBack({ id, qr, diameter, color, design, hole = false }: { id: string; qr: VectorQr; diameter: number; color: string; design: TagBackStyle; hole?: boolean }) {
  const bottom = `tag-back-bottom-${id}`;
  // Debajo de 30 mm se agrega margen de seguridad interno para tolerar el corte real. La matriz
  // nueva de 25×25 conserva módulos más grandes aun con este pequeño repliegue del contenido.
  const compact = diameter < 30;
  const contentTransform = compact ? "translate(3 3) scale(.94)" : undefined;
  // El mismo borde que el frente (solo en arcoíris): también en el ícono y la flechita.
  const edge = edgeFor(color);
  const ink = { fill: "#fff", ...edge, strokeWidth: 1.5, paintOrder: "stroke" as const, fontWeight: 800, fontFamily: "Poppins, Arial, sans-serif" };
  const phone = <>
    <rect x="0" y="0" width="4.6" height="7.6" rx="1.1" />
    <path d="M 6.7,2.3 A 2.1,2.1 0 0 1 6.7,5.3" /><path d="M 8.6,1.1 A 3.7,3.7 0 0 1 8.6,6.5" /><path d="M 10.5,0 A 5.3,5.3 0 0 1 10.5,7.6" />
  </>;
  // Diseño 3: instrucción conjunta arriba, QR a la izquierda y gesto NFC a la derecha.
  if (design === "v2") return <svg className={tagClass(color)} viewBox="0 0 100 100" width={`${diameter}mm`} height={`${diameter}mm`} overflow="visible" role="img" aria-label="Dorso de la chapita con QR">
    <Background id={`tag-back-${id}`} color={color} diameter={diameter} />
    {hole && <HoleMark />}
    <g transform={contentTransform}>
    <text x="50" y="22" textAnchor="middle" fontSize="5.6" letterSpacing=".15" {...ink}>ESCANEÁ O ACERCÁ</text>
    <text x="50" y="28.6" textAnchor="middle" fontSize="5.6" letterSpacing=".15" {...ink}>TU CELU</text>
    <rect x="11" y="31.2" width="38" height="38" rx="5.5" fill="#fff" />
    <VectorQrImage qr={qr} x={12.5} y={32.7} size={35} />
    <circle cx="69.5" cy="50.2" r="16" fill="#fff" />
    <image href="/pet-tags/vector/tap-phone-bold.svg" x="57.3" y="39.4" width="24.4" height="21.5" />
    <text x="50" y="80.4" textAnchor="middle" fontSize="5.2" letterSpacing=".1" {...ink}>Y AVISALE A MI FAMILIA</text>
    </g>
  </svg>;
  // Diseño 1: cada acción sobre su elemento, gesto NFC primero y QR un poco más grande a la
  // derecha. La "O" central deja claro que son dos alternativas.
  if (design === "v3") return <svg className={tagClass(color)} viewBox="0 0 100 100" width={`${diameter}mm`} height={`${diameter}mm`} overflow="visible" role="img" aria-label="Dorso de la chapita con QR y NFC separados">
    <Background id={`tag-back-${id}`} color={color} diameter={diameter} />
    {hole && <HoleMark />}
    <g transform={contentTransform}>
    <text x="29.5" y="24.1" textAnchor="middle" fontSize="5.1" letterSpacing=".12" {...ink}>ACERCÁ</text>
    <text x="29.5" y="30.1" textAnchor="middle" fontSize="5.1" letterSpacing=".12" {...ink}>TU CELU</text>
    <text x="50" y="27" textAnchor="middle" fontSize="5.1" {...ink}>O</text>
    <text x="71" y="27" textAnchor="middle" fontSize="5.4" letterSpacing=".15" {...ink}>ESCANEÁ</text>
    <circle cx="29.5" cy="50.2" r="16" fill="#fff" />
    <image href="/pet-tags/vector/tap-phone-bold.svg" x="17.3" y="39.4" width="24.4" height="21.5" />
    <rect x="50.5" y="29.7" width="41" height="41" rx="5.8" fill="#fff" />
    <VectorQrImage qr={qr} x={51.9} y={31.1} size={38.2} />
    <text x="50" y="80.4" textAnchor="middle" fontSize="5.2" letterSpacing=".1" {...ink}>Y AVISALE A MI FAMILIA</text>
    </g>
  </svg>;
  // Diseño 4: la composición del Diseño 3, con el QR más grande y "TU CELU" alineado sobre el
  // sector NFC para que la segunda línea complete visualmente la opción de la derecha.
  if (design === "v4") return <svg className={tagClass(color)} viewBox="0 0 100 100" width={`${diameter}mm`} height={`${diameter}mm`} overflow="visible" role="img" aria-label="Dorso de la chapita con QR grande">
    <Background id={`tag-back-${id}`} color={color} diameter={diameter} />
    {hole && <HoleMark />}
    <g transform={contentTransform}>
    <text x="29.5" y="22.4" textAnchor="middle" fontSize="5.5" letterSpacing=".05" {...ink}>ESCANEÁ</text>
    <text x="49.5" y="22.4" textAnchor="middle" fontSize="5.3" {...ink}>O</text>
    <text x="69.5" y="22.4" textAnchor="middle" fontSize="5.5" letterSpacing=".05" {...ink}>ACERCÁ</text>
    <text x="69.5" y="28.8" textAnchor="middle" fontSize="5.4" letterSpacing=".08" {...ink}>TU CELU</text>
    <rect x="9" y="29.7" width="41" height="41" rx="5.8" fill="#fff" />
    <VectorQrImage qr={qr} x={10.4} y={31.1} size={38.2} />
    <circle cx="69.5" cy="50.2" r="16" fill="#fff" />
    <image href="/pet-tags/vector/tap-phone-bold.svg" x="57.3" y="39.4" width="24.4" height="21.5" />
    <text x="50" y="80.4" textAnchor="middle" fontSize="5.2" letterSpacing=".1" {...ink}>Y AVISALE A MI FAMILIA</text>
    </g>
  </svg>;
  return <svg className={tagClass(color)} viewBox="0 0 100 100" width={`${diameter}mm`} height={`${diameter}mm`} overflow="visible" role="img" aria-label="Dorso de la chapita con QR">
    <defs><path id={bottom} d="M 11.5,50 A 38.5,38.5 0 0 0 88.5,50" /></defs>
    <Background id={`tag-back-${id}`} color={color} diameter={diameter} />
    {hole && <HoleMark />}
    <g transform={contentTransform}>
    {design === "paws" && <><Paw x={25} y={19} size={9} rotate={-20} /><Paw x={76} y={20} size={9} rotate={20} /><Paw x={87} y={63} size={7} rotate={-10} /></>}
    {design === "cat" && <>
      <path d="M 14.5,34 L 16.5,22.5 L 25.5,30.5 Z" fill="#fff" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <path d="M 45.5,34 L 43.5,22.5 L 34.5,30.5 Z" fill="#fff" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <path d="M 17.5,30 L 18.5,26 L 22,29 Z" fill="#ffb3c6" /><path d="M 42.5,30 L 41.5,26 L 38,29 Z" fill="#ffb3c6" />
    </>}
    {design === "dog" && <>
      <path d="M 15,31 C 7,29 3,38 5,48 C 6,53 10,54 13,50 Z" fill="#fff" />
      <path d="M 45,31 C 51,30 54,37 53,46 C 52.5,50 49.5,51 47.5,48 Z" fill="#fff" />
    </>}
    {/* El QR lo más grande posible sin salir del margen de seguridad (2 mm del borde a 30 mm). */}
    <rect x="10" y="27" width="40" height="40" rx="5.5" fill="#fff" />
    <VectorQrImage qr={qr} x={11.5} y={28.5} size={37} />
    {design !== "dog" && <polygon points="56,44 51.5,47.5 56,51" fill="#fff" {...edge} strokeWidth="1.2" paintOrder="stroke" />}
    <text x="58" y="39.5" fontSize="6.4" letterSpacing=".2" {...ink}>ESCANEÁ</text>
    <text x="58" y="47.3" fontSize="6.4" letterSpacing=".2" {...ink}>O ACERCÁ</text>
    <text x="58" y="55.1" fontSize="6.4" letterSpacing=".2" {...ink}>TU CELU</text>
    <g transform="translate(58.5 58.5)" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g {...edge} strokeWidth="2.6">{phone}</g>
      <g stroke="#fff" strokeWidth="1.2">{phone}</g>
    </g>
    <text fontSize="5.2" letterSpacing=".3" {...ink}><textPath href={`#${bottom}`} startOffset="50%" textAnchor="middle">Y AVISALE A MI FAMILIA</textPath></text>
    </g>
  </svg>;
});
