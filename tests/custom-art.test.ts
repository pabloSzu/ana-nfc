import { test } from "node:test";
import assert from "node:assert/strict";
import { center, cleanArt, cleanFront, cropBox, defaultFront } from "../app/admin/chapitas/[id]/imprimir/custom-art.ts";

const shape = { tag: "path", attrs: { d: "M0 0L10 10Z", fill: "#abc" }, children: [] };
const main = { box: "0 0 10 10", root: { tag: "g", attrs: {}, children: [shape] } };
const art = { main, stock: center, named: { zoom: 120, x: 3, y: -5 } };

test("conserva el dibujo y los encuadres independientes con y sin patitas", () => {
  assert.deepEqual(cleanArt(art), art);
  assert.deepEqual(cleanArt({ ...art, paws: main }), { ...art, paws: main });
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

test("rechaza marcos fuera de rango", () => {
  for (const bad of [{ cropWidth: 121 }, { cropHeight: 0 }, { circle: "si" }, { cropHeight: NaN }]) {
    assert.equal(cleanFront({ ...defaultFront, stock: { ...center, ...bad } }), undefined);
  }
});
