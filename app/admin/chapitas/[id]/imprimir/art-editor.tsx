import { useLayoutEffect, useRef, useState } from "react";
import { center, importSvg, SVG_BYTES, type CustomArt } from "./custom-art";

export function ArtEditor({ art, named, compact, onChange }: { compact?: boolean; art?: CustomArt; named: boolean; onChange: (value?: CustomArt) => void }) {
  const [error, setError] = useState("");
  const request = useRef(0);
  const latest = useRef(onChange);
  useLayoutEffect(() => { latest.current = onChange; });
  useLayoutEffect(() => () => { request.current++; }, []);
  const slot = named ? "named" : "stock";
  const upload = (label: string) => <label className="ps-art-upload">{label}
    <input type="file" accept=".svg,image/svg+xml" onChange={async event => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      const id = ++request.current;
      setError("");
      try {
        if (!/\.svg$/i.test(file.name) || file.size > SVG_BYTES) throw new Error("Elegí un SVG vectorizado de hasta 4 MB.");
        const xml = await file.text();
        if (id !== request.current) return;
        const drawing = importSvg(xml);
        // La corrección de transparencia arranca prendida: tapa las líneas finas entre trazados.
        const next = { fixTransparency: true, main: drawing, stock: center, named: center };
        if (JSON.stringify(next).length > 4_300_000) throw new Error("Simplificá los trazados de la imagen.");
        latest.current(next);
      } catch (e) { setError(e instanceof Error ? e.message : "No se pudo leer el SVG."); }
    }} />
  </label>;
  return <div className="ps-art">
    {upload(art ? "Cambiar carita (.SVG)" : "Subir mascota personalizada (.SVG)")}
    {!art && <small>Subí la carita sin patitas en SVG de colores planos (hasta 4 MB y 10.000 elementos).</small>}
    {art && <>
      <label className="ps-art-opacity">
        <input type="checkbox" checked={!!art.fixTransparency} onChange={e => onChange({ ...art, fixTransparency: e.target.checked })} />
        Corregir transparencia del SVG
      </label>
      <small>Si se ve el fondo a través de la carita, activá esta opción. Puede cambiar las sombras.</small>
      {art.paws && <small>Si cambiás la carita, el nuevo SVG reemplaza las dos ilustraciones anteriores.</small>}
      {!compact && (["zoom", "x", "y"] as const).map((key, index) => <label key={key}>{["Tamaño", "Horizontal", "Vertical"][index]}
        <input type="range" min={index ? -30 : 50} max={index ? 30 : 180} value={art[slot][key]} onChange={e => onChange({ ...art, [slot]: { ...art[slot], [key]: Number(e.target.value) } })} />
        <span>{art[slot][key]}%</span>
      </label>)}
      {!compact && <button type="button" onClick={() => onChange({ ...art, [slot]: center })}>Restablecer encuadre</button>}
      <button type="button" onClick={() => { request.current++; setError(""); onChange(); }}>Quitar dibujo y volver al catálogo</button>
    </>}
    {error && <small role="alert">{error}</small>}
  </div>;
}
