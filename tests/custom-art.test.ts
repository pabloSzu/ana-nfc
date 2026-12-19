import { test } from "node:test";
import assert from "node:assert/strict";
import { opaquePaint, behindPlate, catalogPawOffset, center, cleanArt, cleanFront, cropBox, defaultFront, defaultPaws, drawingBounds, versionForBatch, frontForArt, pawCenter, pawMode } from "../app/admin/chapitas/[id]/imprimir/custom-art.ts";

const shape = { tag: "path", attrs: { d: "M0 0L10 10Z", fill: "#abc" }, children: [] };
const main = { box: "0 0 10 10", root: { tag: "g", attrs: {}, children: [shape] } };
const art = { main, stock: center, named: { zoom: 120, x: 3, y: -5 } };

test("conserva el dibujo y los encuadres independientes con y sin patitas", () => {
  assert.deepEqual(cleanArt(art), art);
  assert.deepEqual(cleanArt({ ...art, paws: main }), { ...art, paws: main });
});

test("la corrección del SVG se guarda sin modificar el original ni rellenar huecos", () => {
  const fixed = { ...art, fixTransparency: true };
  assert.deepEqual(cleanArt(JSON.parse(JSON.stringify(fixed))), fixed);
  assert.deepEqual(cleanArt({ ...fixed, fixTransparency: false }), art);
  assert.deepEqual(cleanArt({ ...fixed, fixTransparency: "true" }), art);
  for (const key of ["opacity", "fill-opacity", "stroke-opacity"]) {
    assert.equal(opaquePaint(key, ".45"), "1");
    assert.equal(opaquePaint(key, "0"), "0");
  }
  for (const paint of ["none", "transparent", "#fff0", "#ffeedd00", "rgba(1,2,3,0)"]) {
    assert.equal(opaquePaint("fill", paint), paint);
  }
  assert.equal(opaquePaint("fill", "#abc8"), "#abc");
  assert.equal(opaquePaint("stroke", "#11223388"), "#112233");
  assert.equal(opaquePaint("color", "rgba(1,2,3,0.5)"), "rgb(1,2,3)");
  assert.equal(opaquePaint("d", shape.attrs.d), shape.attrs.d);
});

test("rechaza imágenes, contenido activo, recursos externos y encuadres inválidos", () => {
  for (const child of [{ ...shape, tag: "image" }, { ...shape, tag: "script" }, { ...shape, attrs: { onload: "alert(1)" } }, { ...shape, attrs: { fill: "url(https://example.org)" } }]) {
    assert.equal(cleanArt({ ...art, paws: { ...main, root: { ...main.root, children: [child] } } }), undefined);
  }
  assert.equal(cleanArt({ ...art, stock: { ...center, zoom: 500 } }), undefined);
  assert.equal(cleanArt({ ...art, main: { ...main, box: "0 0 0 0" } }), undefined);
});

test("admite ilustraciones detalladas de más de 1,6 MB y limita los elementos por dibujo", () => {
  const path = { ...shape, attrs: { d: "M0 0" + "L1 2".repeat(100) + "Z" } };
  const withPaths = (count: number) => ({ ...art, main: { ...main, root: { ...main.root, children: Array(count).fill(path) } } });
  assert.equal(cleanArt(withPaths(6991))?.main.root.children.length, 6991);
  assert.equal(cleanArt(withPaths(10001)), undefined);
  assert.equal(cleanArt(withPaths(10000)), undefined); // Más de 4 MB en atributos.
});

test("conserva los ajustes de cada frente y los giros independientes al guardar", () => {
  const named = { zoom: 92, x: 9, y: -5, angle: 17 };
  const front = { ...defaultFront, style: "minimal", lettering: 87, named };
  assert.deepEqual(cleanFront(JSON.parse(JSON.stringify(front))), front);
  assert.deepEqual(cleanArt({ ...art, named })?.named, named);
  assert.equal(cleanFront({ ...front, style: "desconocido" }), undefined);
  assert.equal(cleanFront({ ...front, lettering: 116 }), undefined);
  assert.equal(cleanFront({ ...front, stock: { ...center, angle: -181 } }), undefined);
  assert.equal(cleanArt({ ...art, named: { ...named, angle: Infinity } }), undefined);
});

test("el recorte conserva el apoyo en la placa y el zoom es independiente", () => {
  const bounds = { width: 60, height: 40, y: 22 };
  const named = { ...center, cropWidth: 75, cropHeight: 80 };
  assert.deepEqual(cropBox(bounds, named, true), { x: 7.5, y: 8, width: 45, height: 32, maxHeight: 105 });
  assert.deepEqual(cropBox(bounds, named, true), cropBox(bounds, { ...named, zoom: 155 }, true));
  const circle = { ...named, circle: true };
  const box = cropBox(bounds, circle, true);
  assert.equal(box.width, box.height);
  assert.equal(box.y + box.height, bounds.height);
  assert.deepEqual(cleanArt({ ...art, named: circle })?.named, circle);
  assert.deepEqual(cleanFront({ ...defaultFront, named: circle })?.named, circle);
  assert.equal(cropBox(bounds, { ...center, cropHeight: 110 }, true).y + bounds.y, 20);
  assert.equal(cropBox(bounds, named, false).y, 4);
});

test("al bajar un SVG con nombre el recorte acompaña la cara sin mover el catálogo", () => {
  for (const design of ["brand", "titled"]) {
    const down = { ...center, y: 10 };
    for (const custom of [true, false]) {
      const bounds = drawingBounds(design, true, custom);
      assert.equal(cropBox(bounds, center, true).y, 0);
      assert.equal(cropBox(bounds, down, true).y, custom ? 0.8 : 0);
      assert.equal(cropBox(drawingBounds(design, true, custom, 6), down, true).y, 0);
    }
  }
});

test("rechaza marcos fuera de rango", () => {
  for (const bad of [{ cropWidth: 121 }, { cropHeight: 0 }, { circle: "si" }, { cropHeight: NaN }]) {
    assert.equal(cleanFront({ ...defaultFront, stock: { ...center, ...bad } }), undefined);
  }
});

test("los SVG van sobre la placa con o sin patas y las reimpresiones conservan sus capas", () => {
  const behind = { ...defaultFront, behindPlate: true };
  assert.deepEqual(cleanFront(JSON.parse(JSON.stringify(behind))), behind);
  assert.deepEqual(cleanFront(defaultFront), defaultFront);
  const above = cleanFront({ ...behind, behindPlate: false });
  assert.equal(above?.behindPlate, false);
  assert.equal(behindPlate("none", above), false);
  for (const mode of ["none", "original", "pair"] as const) {
    assert.equal(behindPlate(mode, defaultFront), false);
    assert.equal(behindPlate(mode, behind), false);
  }
  assert.equal(behindPlate("none", defaultFront, versionForBatch({ frontVersion: 6 })), true);
  assert.equal(behindPlate("none", defaultFront, 2), false);
  assert.equal(behindPlate("original", defaultFront), false);
  assert.equal(behindPlate("original", behind, 6), true);
  assert.equal(behindPlate("pair", above, 6), true);
  assert.equal(cleanFront({ ...behind, behindPlate: "false" }), undefined);
});

test("patitas automáticas conservan estilo y SVG propio al desactivarlas y guardar", () => {
  for (const coat of ["short", "long", "curly"]) {
    for (const enabled of [true, false]) {
      const pawPair = { ...defaultPaws, enabled, coat, color: "#51321c", spacing: 32, size: 120, height: -4 };
      const front = { ...defaultFront, behindPlate: true, pawPair };
      assert.deepEqual(cleanFront(JSON.parse(JSON.stringify(front))), front);
      const custom = { ...front, pawPair: { ...pawPair, svg: main } };
      assert.deepEqual(cleanFront(custom), custom);
    }
  }
});

test("las patitas validan medidas, color y trazados igual que la mascota", () => {
  const invalidSvg = { ...main, root: { ...main.root, children: [{ ...shape, tag: "image" }] } };
  for (const patch of [{ enabled: 1 }, { coat: "otro" }, { color: "url(#x)" }, { size: 150 }, { height: -11 }, { spacing: 15 }, { svg: invalidSvg }]) {
    assert.equal(cleanFront({ ...defaultFront, pawPair: { ...defaultPaws, ...patch } }), undefined);
  }
});

test("las patitas siguen la cara y quedan dentro del borde de la placa", () => {
  assert.equal(pawCenter(defaultPaws, 6), 56);
  assert.equal(pawCenter(defaultPaws, -6), 44);
  const wide = { ...defaultPaws, size: 100, spacing: 36 };
  assert.equal(pawCenter(wide, 18), 53);
  assert.equal(pawCenter(wide, -18), 47);
  assert.equal(pawCenter({ ...defaultPaws, followFace: false }, 10), 50);
  const legacy = { enabled: true, color: "#fff6e7", size: 100, spacing: 26, height: 0, coat: "curly" as const };
  assert.deepEqual(cleanFront({ ...defaultFront, pawPair: legacy })?.pawPair, legacy);
  assert.equal(pawCenter(legacy, -12), 50);
});

test("El catálogo conserva el dibujo completo aun con ajustes anteriores de patitas", () => {
  const pair = { ...defaultFront, pawPair: { ...defaultPaws, enabled: true } };
  assert.equal(pawMode(pair), "original");
  assert.equal(pawMode({ ...pair, hidePaws: true }), "original");
  assert.equal(pawMode(pair, art), "pair");
  assert.equal(pawMode({ ...pair, hidePaws: true }, art), "none");
  assert.equal(pawMode(frontForArt(pair, undefined, art), art), "none");
  assert.deepEqual(frontForArt(pair, art, undefined), defaultFront);
  assert.equal(frontForArt(pair, art, art), pair);
});

test("Los diseños anteriores conservan su ilustración completa y los ajustes de patitas", () => {
  const full = { ...art, paws: main };
  const pair = { ...defaultFront, pawPair: { ...defaultPaws, enabled: true } };
  const hidden = cleanFront({ ...pair, hidePaws: true });
  assert.equal(pawMode(), "original");
  assert.equal(pawMode(undefined, art), "none");
  assert.equal(pawMode(undefined, full), "original");
  assert.equal(pawMode(hidden), "original");
  assert.equal(pawMode(hidden, full), "none");
  assert.equal(pawMode({ ...hidden!, hidePaws: false }, full), "pair");
  assert.equal(pawMode(frontForArt(hidden, art, full), full), "original");
  assert.equal(cleanFront({ ...pair, hidePaws: "no" }), undefined);
});

test("BioNFC amplía ambos recortes y conserva la geometría de lotes impresos", () => {
  const old = drawingBounds("brand", true, true, versionForBatch({}));
  const previous = drawingBounds("brand", true, true, versionForBatch({ frontVersion: 2 }));
  const next = drawingBounds("brand", true, true, versionForBatch(null));
  assert.deepEqual([old.width, old.height, old.plateY], [60, 40, 58.5]);
  assert.deepEqual([previous.width, previous.height, previous.plateY], [70, 50, 64.5]);
  assert.deepEqual([next.width, next.height, next.plateY], [70, 51.7, 66.2]);
  assert.equal(versionForBatch({ frontVersion: 3 }), 3);
  assert.equal(versionForBatch({ frontVersion: 4 }), 4);
  assert.equal(versionForBatch({ frontVersion: 5 }), 5);
  for (const circle of [true, false]) {
    const frame = { ...center, circle };
    assert.ok(cropBox(next, frame, true).width > cropBox(old, frame, true).width);
    for (const style of ["brand", "minimal", "classic", "titled"]) {
      const bounds = drawingBounds(style, true, true);
      const crop = cropBox(bounds, { ...frame, cropHeight: 110 }, true);
      assert.ok(bounds.y + crop.y >= bounds.minY);
      assert.equal(bounds.y + crop.y + crop.height, bounds.plateY + 3.5);
      const stock = drawingBounds(style, false, true);
      assert.ok(stock.y + stock.height <= 80 + stock.logoShift);
      assert.ok(bounds.plateY + 15.5 + 0.55 < (style === "classic" ? 76 : 82) + bounds.logoShift);
    }
  }
});

test("El margen del catálogo se compensa según la altura de la ilustración", () => {
  for (const version of [1, 2, 3] as const) {
    const { height } = drawingBounds("brand", true, false, version);
    assert.equal(catalogPawOffset("golden", height), 0);
    for (const [id, gap, pixels] of [["pug-fawn", 57, 673], ["boxer", 34, 702], ["labrador-black", 21, 607]] as const) {
      assert.ok(Math.abs(catalogPawOffset(id, height) - height * gap / pixels) < 0.001);
    }
  }
});
