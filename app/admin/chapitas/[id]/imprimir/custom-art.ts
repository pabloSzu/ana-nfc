export const SVG_BYTES = 4_000_000;
export const SVG_ELEMENTS = 10_000;
export type Shape = { tag: string; attrs: Record<string, string>; children: Shape[] };
export type Drawing = { box: string; root: Shape };
export type Frame = { zoom: number; x: number; y: number; angle?: number; circle?: boolean; cropWidth?: number; cropHeight?: number };
export const center: Frame = { zoom: 100, x: 0, y: 0 };
export type CustomArt = { main: Drawing; paws?: Drawing; stock: typeof center; named: typeof center };
const tags = new Set("g path circle ellipse rect polygon polyline line".split(" "));
const numbers = new Set("x y x1 y1 x2 y2 r rx ry cx cy width height points opacity stroke-width stroke-opacity fill-opacity stroke-miterlimit stroke-dasharray stroke-dashoffset".split(" "));
function check(ok: unknown): asserts ok {
  if (!ok) throw new Error("Usá un SVG simple con trazados y colores planos. Convertí textos a curvas y quitá estilos CSS, máscaras y efectos.");
}

// Validación compartida por la importación y el servidor. Nunca se inyecta XML crudo.
function drawing(value: Drawing): Drawing {
  check(typeof value?.box === "string" && value.box.length < 160);
  const box = value.box.trim().split(/[\s,]+/).map(Number);
  check(box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0);
  let count = 0, shapes = 0, length = 0;
  function visit(node: Shape, depth: number): Shape {
    check(depth < 32 && ++count <= SVG_ELEMENTS + 1 && tags.has(node.tag) && Array.isArray(node.children));
    check(node.tag === "g" || !node.children.length);
    if (node.tag !== "g") shapes++;
    const attrs: Record<string, string> = {};
    for (const [key, val] of Object.entries(node.attrs)) {
      check(typeof val === "string" && (length += val.length) <= SVG_BYTES);
      if (numbers.has(key)) check(/^[\d.,+eE%\s-]+$/.test(val));
      else if (["fill","stroke","color"].includes(key)) check(/^(#[a-f\d]{3,8}|[a-z]+|rgba?\([\d.,%\s]+\))$/i.test(val));
      else if (key === "d") check(/^[MmZzLlHhVvCcSsQqTtAaEe\d.,+\s-]+$/.test(val));
      else if (key === "transform") check(/^(?:(?:matrix|translate|scale|rotate|skewX|skewY)\([\d.,+eE\s-]+\)[,\s]*)+$/.test(val));
      else check(["fill-rule","stroke-linejoin","stroke-linecap","clip-rule"].includes(key) && /^[a-z-]+$/.test(val));
      attrs[key] = val;
    }
    return { tag: node.tag, attrs, children: node.children.map(child => visit(child, depth + 1)) };
  }
  const root = visit(value.root, 0);
  check(shapes && root.tag === "g");
  return { box: box.join(" "), root };
}
export function cleanArt(input: unknown): CustomArt | undefined {
  if (!input) return;
  try {
    const art = input as CustomArt;

    return { main: drawing(art.main), ...(art.paws ? { paws: drawing(art.paws) } : {}), stock: cleanFrame(art.stock), named: cleanFrame(art.named) };
  } catch { return; }
}
export function importSvg(xml: string): Drawing {
  check(xml.length <= SVG_BYTES && !/<!DOCTYPE|<!ENTITY/i.test(xml));
  const svg = new DOMParser().parseFromString(xml, "image/svg+xml").documentElement;
  check(svg.localName === "svg" && !svg.querySelector("parsererror"));
  if (svg.querySelector("image, feImage")) throw new Error("El SVG contiene una imagen de mapa de bits. Vectorizala antes de subirla.");
  if (svg.getElementsByTagName("*").length > SVG_ELEMENTS) throw new Error("El SVG supera los 10.000 elementos. Simplificá los trazados antes de subirlo.");
  function parse(el: Element, depth: number): Shape {
    check(depth < 32);
    const attrs: Record<string, string> = {};
    for (const attr of el.attributes) {
      if (["id","xmlns","xmlns:xlink","version","aria-label","role"].includes(attr.name)) continue;
      if (!depth && ["viewBox","width","height","x","y"].includes(attr.name)) continue;
      attrs[attr.name] = attr.value.trim();
    }
    const children = Array.from(el.children).filter(c => !["title","desc","metadata"].includes(c.localName)).map(c => parse(c, depth + 1));
    return { tag: depth ? el.localName : "g", attrs, children };
  }
  const size = (key: string) => svg.getAttribute(key)?.replace(/px$/, "");
  return drawing({ box: svg.getAttribute("viewBox") || ["0","0",size("width"),size("height")].join(" "), root: parse(svg, 0) });
}

export function cleanFrame(f: Frame): Frame {
  check([f.zoom, f.x, f.y, f.angle ?? 0].every(Number.isFinite) && f.zoom >= 50 && f.zoom <= 180 && Math.abs(f.x) <= 30 && Math.abs(f.y) <= 30 && Math.abs(f.angle ?? 0) <= 180);
  check(f.circle === undefined || typeof f.circle === "boolean");
  check(f.cropWidth === undefined || (Number.isFinite(f.cropWidth) && f.cropWidth >= 40 && f.cropWidth <= 120));
  check(f.cropHeight === undefined || (Number.isFinite(f.cropHeight) && f.cropHeight >= 40 && f.cropHeight <= 110));
  return {
    zoom: f.zoom, x: f.x, y: f.y, ...(f.angle ? { angle: f.angle } : {}),
    ...(f.circle ? { circle: true } : {}),
    ...(f.cropWidth && f.cropWidth !== 100 ? { cropWidth: f.cropWidth } : {}),
    ...(f.cropHeight && f.cropHeight !== 100 ? { cropHeight: f.cropHeight } : {}),
  };
}

export type PawPair = {
  enabled: boolean;
  coat: "short" | "long" | "curly";
  color: string;
  size: number;
  spacing: number;
  height: number;
  followFace?: boolean;
  svg?: Drawing;
};
export const defaultPaws: PawPair = { enabled: false, coat: "short", color: "#fff6e7", size: 76, spacing: 21, height: 5, followFace: true };
// Las patitas siguen el centro horizontal del dibujo, sin salir de la placa redondeada.
export function pawCenter(pair: PawPair, offset: number) {
  if (!pair.followFace) return 50;
  const margin = Math.max(0, 27 - pair.spacing / 2 - 6 * pair.size / 100);
  return 50 + Math.max(-margin, Math.min(margin, offset));
}

const PAW_LIMIT = 150_000;

function cleanPaws(p: PawPair): PawPair {
  check(typeof p.enabled === "boolean" && ["short", "long", "curly"].includes(p.coat));
  check(typeof p.color === "string" && /^#[a-f0-9]{6}$/i.test(p.color));
  check([p.size, p.spacing, p.height].every(Number.isFinite));
  check(p.followFace === undefined || typeof p.followFace === "boolean");
  check(p.size >= 45 && p.size <= 135 && p.spacing >= 16 && p.spacing <= 40 && p.height >= -10 && p.height <= 20);
  const svg = p.svg && drawing(p.svg);
  if (svg) check(JSON.stringify(svg).length <= PAW_LIMIT);
  return { enabled: p.enabled, coat: p.coat, color: p.color, size: p.size, spacing: p.spacing, height: p.height, ...(p.followFace !== undefined ? { followFace: p.followFace } : {}), ...(svg ? { svg } : {}) };
}

export type FrontEdit = { hidePaws?: boolean; pawPair?: PawPair; behindPlate?: boolean; style: "brand" | "classic" | "minimal"; lettering: number; stock: Frame; named: Frame };
export const defaultFront: FrontEdit = { style: "brand", lettering: 100, stock: center, named: center };
// Un dibujo completo del catálogo o un segundo SVG ya incluye las patas.
export function pawMode(front?: FrontEdit, art?: CustomArt) {
  if (front?.hidePaws) return "none";
  if (front?.pawPair?.enabled) return "pair";
  return !art || art.paws ? "original" : "none";
}

export function frontForArt(front: FrontEdit | undefined, before?: CustomArt, after?: CustomArt) {
  if (!front || !after?.paws || after.paws === before?.paws) return front;
  return { ...front, hidePaws: false, pawPair: front.pawPair && { ...front.pawPair, enabled: false } };
}

export function cleanFront(input: unknown): FrontEdit | undefined {
  if (!input) return;
  try {
    const f = input as FrontEdit;
    check(["brand", "classic", "minimal"].includes(f.style) && Number.isFinite(f.lettering) && f.lettering >= 70 && f.lettering <= 115);
    check(f.hidePaws === undefined || typeof f.hidePaws === "boolean");
    check(f.behindPlate === undefined || typeof f.behindPlate === "boolean");
    return { ...(f.hidePaws ? { hidePaws: true } : {}), ...(f.pawPair ? { pawPair: cleanPaws(f.pawPair) } : {}), ...(f.behindPlate ? { behindPlate: true } : {}), style: f.style, lettering: f.lettering, stock: cleanFrame(f.stock), named: cleanFrame(f.named) };
  } catch { return; }
}

// Coordenadas de la chapita en un lienzo de 100 × 100. La base del dibujo
// pisa 3,5 unidades de la placa para que las patitas apoyen sobre el borde.
export function drawingBounds(design: string, named: boolean, custom: boolean, legacy = false) {
  if (!legacy && (design === "brand" || design === "minimal" || design === "classic")) {
    const classic = design === "classic";
    const y = classic ? 20.5 : design === "minimal" ? 11.5 : named ? 18 : 20.5;
    const plateY = classic ? 60 : 64.5;
    const bottom = named ? plateY + 3.5 : classic ? 75 : 80;
    const minY = classic ? 20 : design === "minimal" ? 10 : 15;
    return { width: named ? 70 : 76, height: bottom - y, y, minY, plateY, safeEdge: true };
  }
  const offset = ["test2", "test3", "test5"].includes(design) ? 3 : 0;
  const room = design === "brand" || design === "minimal" ? 2 : 0;
  const extra = design === "minimal" ? 8 : 0;
  return {
    width: named ? 60 : 64,
    height: (named ? 38 : custom ? 51 : 54) + room + extra,
    y: 22 + offset - extra,
    plateY: 56.5 + room + offset, minY: extra ? 10 : 20, safeEdge: false,
  };
}

// La ventana recorta el dibujo sin cambiar su escala ni el punto de apoyo sobre la placa.
export function cropBox(bounds: { width: number; height: number; y: number; minY?: number }, frame: Frame, named: boolean) {
  const top = bounds.minY ?? (bounds.y < 20 ? 10 : 20);
  const maxHeight = Math.min(110, Math.floor(100 * (bounds.height + bounds.y - top) / bounds.height));
  const height = bounds.height * Math.min(maxHeight, frame.cropHeight ?? 100) / 100;
  const width = frame.circle ? height : bounds.width * (frame.cropWidth ?? 100) / 100;
  const y = (bounds.height - height) * (named || height > bounds.height ? 1 : .5);
  return { x: (bounds.width - width) / 2, y, width, height, maxHeight };
}
