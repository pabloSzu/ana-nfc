import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { catalogOutlines } from "../app/admin/chapitas/[id]/imprimir/custom-art.ts";

const root = new URL("../public/pet-tags/", import.meta.url);
for (const dir of ["named-fine", "vector/named-fine"]) {
  await mkdir(new URL(dir, root), { recursive: true });
}

for (const [id, [ink, scale, pathNumber = 1]] of Object.entries(catalogOutlines)) {
  const original = await readFile(new URL(`vector/named/${id}.svg`, root), "utf8");
  const [, width, height] = original.match(/viewBox="0 0 (\d+) (\d+)"/);
  const dx = (width * (1 - scale) / 2).toFixed(3);
  const dy = (height * (1 - scale) / 2).toFixed(3);
  // La silueta es un relleno oscuro debajo del pelaje. Ajustar solo ese trazado.
  let index = 0;
  const svg = original.replace(/<path fill="#([0-9a-f]{6})"/gi, (tag, color) => {
    if (++index !== pathNumber) return tag;
    if (color.match(/../g).some(channel => parseInt(channel, 16) > 48)) {
      throw new Error(`Revisar silueta de ${id}`);
    }
    return `<path fill="${ink}" transform="translate(${dx} ${dy}) scale(${scale})"`;
  });
  if (original === svg) throw new Error(`Falta el contorno de ${id}`);
  await writeFile(new URL(`vector/named-fine/${id}.svg`, root), svg);
  const preview = await sharp(Buffer.from(svg), { density: 144 })
    .resize(Number(width), Number(height)).png().toBuffer();
  await writeFile(new URL(`named-fine/${id}.png`, root), preview);
}
