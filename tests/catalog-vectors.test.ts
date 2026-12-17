import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import sharp from "sharp";
import { catalogFrame, center, catalogOutlines, catalogPawOffset, drawingBounds, FRONT_VERSION, namedCatalogPath } from "../app/admin/chapitas/[id]/imprimir/custom-art.ts";

const root = new URL("../public/pet-tags/", import.meta.url);
const faces = readdirSync(new URL("faces/", root)).filter(name => name.endsWith(".png"));

test("Cada carita tiene un SVG de impresión con y sin patitas", () => {
  assert.ok(faces.length >= 53);
  assert.deepEqual(readdirSync(new URL("named/", root)).filter(name => name.endsWith(".png")).sort(), faces.sort());
  for (const file of faces) {
    const id = file.slice(0, -4);
    assert.equal(namedCatalogPath(id, 2), "/pet-tags/named/" + file);
    const paths = new Set(["faces/" + file, "named/" + file, namedCatalogPath(id, FRONT_VERSION).slice("/pet-tags/".length)]);
    for (const path of paths) {
      const png = readFileSync(new URL(path, root));
      const svg = readFileSync(new URL("vector/" + path.replace(/\.png$/, ".svg"), root), "utf8");
      assert.ok(svg.includes(`viewBox="0 0 ${png.readUInt32BE(16)} ${png.readUInt32BE(20)}"`), path);
      assert.match(svg, /<path\b[^>]* d="M/, path);
      assert.doesNotMatch(svg, /<(?!svg\b|path\b|\/svg\b)|data:|href=|url\(/i, path);
    }
  }
});

test("Las variantes conservan los trazados originales del catálogo", () => {
  for (const [id, [ink]] of Object.entries(catalogOutlines)) {
    assert.ok(faces.includes(id + ".png"), id);
    const read = (folder: string) => readFileSync(new URL(`vector/${folder}/${id}.svg`, root), "utf8");
    const fine = read("named-fine");
    assert.ok(fine.includes(`fill="${ink}" transform=`), id);
    assert.deepEqual(fine.match(/ d="[^"]+"/g), read("named").match(/ d="[^"]+"/g), id);
  }
});

for (const style of ["brand", "titled"]) test("Margen de las orejas y patas en el frente " + style, async () => {
  for (const file of faces) {
    const id = file.slice(0, -4);
    for (const named of [false, true]) {
      const path = named ? namedCatalogPath(id, FRONT_VERSION).slice("/pet-tags/".length) : "faces/" + file;
      const box = drawingBounds(style, named, false);
      const { data, info } = await sharp(readFileSync(new URL(path, root))).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
      const frame = named ? center : catalogFrame(id, style, FRONT_VERSION);
      const scale = Math.min(box.width / info.width, box.height / info.height) * frame.zoom / 100;
      const top = box.y + box.height * frame.y / 100 + (named ? box.height - scale * info.height + catalogPawOffset(id, box.height) : (box.height - scale * info.height) / 2);
      let radiusSquared = 0;
      for (let i = 0; i < data.length; i++) {
        if (data[i] < 128) continue;
        const x = (i % info.width - info.width / 2) * scale;
        const y = top + Math.floor(i / info.width) * scale - 50;
        const radius = x*x + y*y;
        if (style === "titled" && y < -11 && radius >= 35 ** 2) assert.fail("El título recorta " + path);
        radiusSquared = Math.max(radiusSquared, radius);
      }
      assert.ok(radiusSquared > 0 && radiusSquared < 46 ** 2, path);
    }
  }
});

test("Caniches sin nombre centrados solo en frentes nuevos con título", () => {
  for (const id of ["poodle", "poodle-black", "poodle-apricot"]) {
    assert.deepEqual(catalogFrame(id,"titled",5), center);
    assert.deepEqual(catalogFrame(id,"brand",FRONT_VERSION), center);
    const frame = catalogFrame(id,"titled",FRONT_VERSION);
    const box = drawingBounds("titled",false,false);
    assert.ok(Math.abs(box.y + box.height * (.5 + frame.y/100) - 49) < .5);
    assert.ok(frame.zoom > 100);
  }
  assert.deepEqual(catalogFrame("french-bulldog","titled",FRONT_VERSION), center);
});
