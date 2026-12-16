import { useLayoutEffect, useRef, useState } from "react";
import { center, importSvg, SVG_BYTES, type CustomArt } from "./custom-art";

export function ArtEditor({ art, named, compact, onChange }: { compact?: boolean; art?: CustomArt; named: boolean; onChange: (value?: CustomArt) => void }) {
  const [error, setError] = useState("");
  const request = useRef(0);
  const latest = useRef({ art, onChange });
  useLayoutEffect(() => { latest.current = { art, onChange }; });
  useLayoutEffect(() => () => { request.current++; }, []);
  const slot = named ? "named" : "stock";
  const upload = (paws: boolean, label: string) => <label className="ps-art-upload">{label}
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
        const { art: current, onChange: apply } = latest.current;
        if (paws && !current) return;
        const next = paws && current
          ? { ...current, paws: drawing, named: center }
          : { main: drawing, stock: center, named: center, ...(current?.paws ? { paws: current.paws, named: current.named } : {}) };
        // El pedido incluye el árbol de trazados y ambas versiones de la unidad.
        if (JSON.stringify(next).length > 4_300_000) throw new Error("Los dibujos de esta chapita pesan demasiado juntos. Simplificá los trazados o usá solo la versión principal.");
        apply(next);
      } catch (e) { setError(e instanceof Error ? e.message : "No se pudo leer el SVG."); }
    }} />
  </label>;
  return <div className="ps-art">
    {upload(false, art ? "Cambiar SVG principal" : "Subir mascota personalizada (.SVG)")}
    {!art && <small>Subí la carita en SVG de colores planos (hasta 4 MB y 10.000 elementos). Agregá un nombre para subir también la versión con patitas.</small>}
    {art && <>
      <small>{named ? art.paws ? "Se imprime la versión con patitas." : "El dibujo principal se apoya en la placa. Podés subir otra versión con patitas." : "Se imprime el dibujo principal. Agregá un nombre para ajustar la versión con placa."}</small>
      {named && upload(true, art.paws ? "Cambiar versión con patitas" : "Subir versión con patitas")}
      {named && art.paws && <button type="button" onClick={() => onChange({ ...art, paws: undefined, named: center })}>Usar el principal con nombre</button>}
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
