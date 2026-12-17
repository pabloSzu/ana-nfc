import { useEffect, useRef, useState, type PointerEvent } from "react";
import { LuCopy, LuMoveDiagonal2, LuRotateCcw, LuX } from "react-icons/lu";
import { PawShape } from "./custom-drawing";
import { behindPlate, center, cropBox, defaultFront, defaultPaws, frontForArt, pawMode, type CustomArt, type PawPair, type Frame, type FrontEdit, type FrontVersion } from "./custom-art";
import { readChoice } from "./tag-choice";
import { ArtEditor } from "./art-editor";
import CharacterPicker from "./character-picker";
import { drawingBounds, isGenericCharacterId, TAG_COLORS, TagFront, type TagCharacterId, type TagPrint } from "./tag-face";

type Props = {
  frontVersion: FrontVersion; initial: TagPrint; number: string; diameter: number; hole: boolean;
  auto: TagCharacterId; autoColor: string;
  cancel: () => void; save: (print: TagPrint) => void;
  duplicate?: (print: TagPrint) => Promise<void>;
};
const limit = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));

export function DrawingLayer({ front = defaultFront, frontVersion, art, onChange }: { frontVersion: FrontVersion; front?: FrontEdit; art?: CustomArt; onChange: (value: FrontEdit, sliding?: boolean) => void }) {
  if (!art || art.paws) return null;
  const pair = front.pawPair ?? defaultPaws;
  const mode = pawMode(front, art);
  function change(patch: Partial<PawPair>, sliding = false) {
    onChange({ ...front, hidePaws: false, pawPair: { ...pair, enabled: true, followFace: true, ...patch } }, sliding);
  }
  return <div className="td-paws">
    <div className="td-paw-choice" role="group" aria-label="Patitas">
      <strong>Patitas</strong>
      <div>
        {[true, false].map(show => <button key={String(show)} type="button" aria-pressed={show === (mode === "pair")}
          onClick={() => { if (show !== (mode === "pair")) onChange({ ...front, hidePaws: !show, pawPair: { ...pair, enabled: true } }); }}>
          {show ? "Sí" : "No"}
        </button>)}
      </div>
    </div>
    {mode === "pair" && <details key="options" className="td-paw-options">
      <summary>Personalizar patitas</summary>
      <div className="td-coats" role="group" aria-label="Pelaje de las patitas">
        {(["short", "long"] as const).map((coat, index) => <button key={coat} type="button" aria-pressed={!pair.svg && pair.coat === coat}
          onClick={() => change({ coat, svg: undefined })}>
          <svg aria-hidden="true" viewBox="-7 -10 14 11"><PawShape fine={frontVersion >= 3} pair={{ ...pair, coat, svg: undefined }} /></svg>
          {["Corto", "Largo"][index]}
        </button>)}
      </div>
      {!pair.svg && <div className="td-palette" role="group" aria-label="Color de las patitas">
        {["#fff6e7", "#f2d19f", "#d57d37", "#874a2c", "#9a989a", "#393538"].map((color, index) => <button key={color} type="button" aria-label={["Crema", "Beige", "Canela", "Marrón", "Gris", "Negro"][index]} aria-pressed={pair.color === color} onClick={() => change({ color })} style={{ background: color }} />)}
        <input type="color" value={pair.color} aria-label="Otro color de patitas" onChange={e => change({ color: e.target.value }, true)} />
      </div>}
      {(["size", "spacing", "height"] as const).map((key, index) => <label key={key} className="td-range">
        {["Tamaño", "Separación", "Altura"][index]}
        <input type="range" min={[45, 16, -10][index]} max={[135, 40, 20][index]} value={pair[key]} onChange={e => change({ [key]: Number(e.target.value) }, true)} />
        <span>{pair[key]}{key === "size" ? "%" : ""}</span>
      </label>)}
      <button type="button" className="td-paw-reset" onClick={() => change({ ...defaultPaws, enabled: true })}>
        <LuRotateCcw aria-hidden="true" /> Restablecer patitas
      </button>
    </details>}
    {mode !== "pair" && <details key="layers">
      <summary>Posición del dibujo</summary>
      <div className="td-layer" role="group" aria-label="Posición del dibujo respecto de la placa">
        <div>
          {[true, false].map(behind => <button key={String(behind)} type="button" aria-pressed={behindPlate(mode, front, frontVersion) === behind}
            onClick={() => onChange({ ...front, behindPlate: behind })}>
            <span aria-hidden="true" className={behind ? "is-behind" : ""} />
            {behind ? "Detrás de la placa" : "Sobre la placa"}
          </button>)}
        </div>
      </div>
    </details>}
  </div>;
}

export default function TagDesigner({ frontVersion, initial, number, diameter, hole, auto, autoColor, cancel, save, duplicate }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(initial);
  const [selected, setSelected] = useState(!!initial.art);
  const [link, setLink] = useState("");
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copy, setCopy] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; frame: Frame; width: number; height: number; action: string } | null>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const front = draft.front ?? defaultFront;
  const controls = !!draft.art || manual;
  const named = !!draft.name?.trim();
  const bounds = drawingBounds(front.style, named, !!draft.art, frontVersion);
  const scale = diameter < 30 ? .94 : 1;
  const slot = named ? "named" : "stock";
  const frame = (draft.art ?? front)[slot];
  const crop = cropBox(bounds, frame, named);
  const character = draft.character && !(named && isGenericCharacterId(draft.character)) ? draft.character : auto;
  const color = draft.color ?? autoColor;
  function patch(change: TagPrint) { setDraft(previous => ({ ...previous, ...change })); }
  function adjust(change: Frame) {
    setSelected(true);
    if (draft.art) patch({ art: { ...draft.art, [slot]: change } });
    else patch({ front: { ...front, [slot]: change } });
  }
  function start(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || drag.current || busy) return;
    if (!(event.target as Element).closest(".td-bounds")) return;
    setSelected(true);
    const rect = event.currentTarget.querySelector("[data-drawing-box]")?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, frame, width: rect.width, height: rect.height, action: (event.target as Element).closest<HTMLElement>("[data-action]")?.dataset.action ?? "move" };
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = (event.clientX - d.x) * 100 / d.width, dy = (event.clientY - d.y) * 100 / d.height;
    if (d.action === "width") return adjust({ ...d.frame, cropWidth: limit((d.frame.cropWidth ?? 100) + 2 * dx, 40, 120) });
    if (d.action === "circle") return adjust({ ...d.frame, cropHeight: limit((d.frame.cropHeight ?? 100) + 2 * dx * d.width / d.height, 40, crop.maxHeight) });
    if (d.action === "height") {
      const initial = Math.min(d.frame.cropHeight ?? 100, crop.maxHeight);
      const top = (initial - 100) / (named || initial > 100 ? 1 : 2) - dy;
      return adjust({ ...d.frame, cropHeight: limit(100 + top * (named || top > 0 ? 1 : 2), 40, crop.maxHeight) });
    }
    adjust(d.action === "zoom" ? { ...d.frame, zoom: limit(d.frame.zoom + dx + dy, 50, 180) }
      : { ...d.frame, x: limit(d.frame.x + dx, -30, 30), y: limit(d.frame.y + dy, -30, 30) });
  }
  async function createCopy() {
    if (!duplicate || busy) return;
    setBusy(true);
    setError("");
    try { await duplicate({ ...draft, character, color }); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo duplicar. Revisá la conexión."); setBusy(false); }
  }
  const slider = (label: string, value: number, min: number, max: number, change: (value: number) => void, unit = "%") =>
    <label className="td-range">{label}<input type="range" min={min} max={max} value={value} onChange={e => change(Number(e.target.value))} /><span>{value}{unit}</span></label>;
  return <dialog ref={dialog} className="td-dialog" aria-labelledby="td-title" onPointerDownCapture={event => {
    if (!(event.target as Element).closest(".td-bounds, .td-zoom, .td-shapes, .td-fine")) setSelected(false);
  }} onCancel={event => { event.preventDefault(); if (event.target === event.currentTarget && !busy) cancel(); }}>
    <header><h2 id="td-title">Editar chapita {number}</h2><button type="button" aria-label="Cerrar sin guardar" disabled={busy} onClick={cancel}><LuX /></button></header>
    <div className="td-body">
      <div className="td-stage">
        <div className="td-canvas" onPointerDown={start} onPointerMove={move} onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) drag.current = null; }}>
          <TagFront frontVersion={frontVersion} id="designer" diameter={diameter} name={draft.name} character={character} color={color} custom={draft.art} front={front} design="brand" hole={hole} />
          {controls && <span data-selected={selected} className={frame.circle ? "td-bounds is-circle" : "td-bounds"} aria-hidden="true" style={{
            width: crop.width * scale + "%",
            top: ((bounds.y + crop.y) * scale + (diameter < 30 ? 3 : 0)) + "%",
            height: crop.height * scale + "%",
          }}>
            <i className="td-handle" data-action="zoom" title="Zoom de la imagen"><LuMoveDiagonal2 /></i>
            <i className="td-grip" data-action={frame.circle ? "circle" : "width"} />
            {!frame.circle && <i className="td-grip" data-action="height" />}
          </span>}
        </div>
        {controls && <><fieldset className="td-zoom" disabled={busy} aria-label="Zoom de la imagen">
          <button type="button" aria-label="Alejar imagen" disabled={frame.zoom <= 50} onClick={() => adjust({ ...frame, zoom: Math.max(50, frame.zoom - 5) })}>−</button>
          {slider("Zoom", frame.zoom, 50, 180, zoom => adjust({ ...frame, zoom }))}
          <button type="button" aria-label="Acercar imagen" disabled={frame.zoom >= 180} onClick={() => adjust({ ...frame, zoom: Math.min(180, frame.zoom + 5) })}>+</button>
        </fieldset>
        <small>{selected ? "Arrastrá la imagen para moverla. Tocá afuera para ocultar el marco." : "Tocá la imagen para volver a editarla."}</small></>}
        <small>Ø {diameter} mm · El diámetro se cambia en Diseño general.</small>
      </div>
      <div className="td-scroll"><fieldset className="td-options" disabled={busy}>
        {frontVersion >= 4 && <details className="td-fine">
          <summary>Usar diseño de un cliente</summary>
          <label className="td-link">Pegá el enlace o mensaje de WhatsApp
            <input type="text" value={link} onChange={e => setLink(e.target.value)} placeholder="Enlace del diseño" />
          </label>
          <button type="button" className="td-paw-reset" disabled={!link.trim()} onClick={() => {
            const choice = readChoice(link);
            if (!choice) { setError("Revisá el enlace del diseño. Comprobá el modelo, el nombre y el color."); return; }
            if (choice.photo && !draft.art) { setError("Este pedido lleva una ilustración propia. Subí primero el SVG de la mascota y volvé a aplicar el enlace."); return; }
            patch(choice.photo ? { name: choice.name, color: choice.color } : {
              name: choice.name, character: choice.character, color: choice.color, front: defaultFront, art: undefined,
            });
            setSelected(false); setManual(false); setLink(""); setError("");
          }}>Ver en esta chapita</button>
        </details>}
        <div className="td-styles">{(["brand","classic","minimal"] as const).map((style, i) => <button type="button" key={style} aria-pressed={front.style === style} onClick={() => patch({ front: { ...front, style } })}>{["BioNFC","Clásico","Simple"][i]}</button>)}</div>
        <label className="td-name">Nombre<input maxLength={14} placeholder="Sin nombre" value={draft.name ?? ""} onChange={e => patch({ name: e.target.value, ...(e.target.value.trim() && !draft.art && isGenericCharacterId(draft.character ?? "") ? { character: undefined } : {}) })} /></label>
        {named && slider("Letras", front.lettering, 70, 115, lettering => patch({ front: { ...front, lettering } }))}
        {named && <DrawingLayer frontVersion={frontVersion} art={draft.art} front={front} onChange={value => patch({ front: value })} />}
        <div className="td-colors">{TAG_COLORS.filter(c => c.id !== "mix").map(c => <button key={c.id} type="button" aria-label={c.label} title={c.label} aria-pressed={color === c.id} style={{ background: c.value }} onClick={() => patch({ color: c.id })} />)}
          <input type="color" aria-label="Color personalizado" value={color.startsWith("#") ? color : "#5365cb"} onChange={e => patch({ color: e.target.value })} />
          <button type="button" className="td-auto" onClick={() => patch({ color: undefined })}>Auto</button>
        </div>
        {!draft.art && <button type="button" className="td-paw-reset" aria-expanded={manual} onClick={() => { setManual(!manual); setSelected(!manual); }}>{manual ? "Ocultar ajustes de imagen" : "Ajustar imagen"}</button>}
        {controls && <><div className="td-heading"><strong>Recorte de la imagen</strong><button type="button" onClick={() => adjust(center)}><LuRotateCcw /> Restablecer</button></div>
        <div className="td-shapes" role="group" aria-label="Forma del recorte">
          <button type="button" aria-pressed={!frame.circle} onClick={() => adjust({ ...frame, circle: false })}>Rectangular</button>
          <button type="button" aria-pressed={!!frame.circle} onClick={() => adjust({ ...frame, circle: true })}>Circular</button>
        </div>
        <details className="td-fine">
          <summary>Ajustes precisos de recorte y posición</summary>
          {!frame.circle && slider("Ancho", frame.cropWidth ?? 100, 40, 120, cropWidth => adjust({ ...frame, cropWidth }))}
          {slider(frame.circle ? "Diámetro" : "Alto", Math.min(frame.cropHeight ?? 100, crop.maxHeight), 40, crop.maxHeight, cropHeight => adjust({ ...frame, cropHeight }))}
          {slider("Giro", frame.angle ?? 0, -180, 180, angle => adjust({ ...frame, angle }), "°")}
          {slider("Horizontal", frame.x, -30, 30, x => adjust({ ...frame, x }))}
          {slider("Vertical", frame.y, -30, 30, y => adjust({ ...frame, y }))}
        </details></>}
        {!draft.art && <CharacterPicker auto={auto} value={draft.character ?? ""} name={draft.name ?? ""} color={color} onChange={id => patch({ character: id || undefined })} onChooseGeneric={id => patch({ character: id, name: "" })} onUpload={() => dialog.current?.querySelector<HTMLInputElement>(".ps-art .ps-art-upload input")?.click()} />}
        <ArtEditor compact art={draft.art} named={named} onChange={art => patch({ art, front: frontForArt(draft.front, draft.art, art) })} />
      </fieldset></div>
    </div>
    {error && <p role="alert">{error}</p>}
    <footer>{copy ? <>
      <small>Se agrega una chapita al lote con este diseño, QR y código nuevos. La original queda igual.</small>
      <button type="button" disabled={busy} onClick={() => setCopy(false)}>Volver</button>
      <button type="button" className="td-primary" disabled={busy} onClick={createCopy}>{busy ? "Creando…" : "Crear copia"}</button>
    </> : <>
      {duplicate && <button type="button" onClick={() => setCopy(true)}><LuCopy /> Duplicar</button>}
      <button type="button" onClick={cancel}>Cancelar</button>
      <button type="button" className="td-primary" onClick={() => save(draft)}>Guardar cambios</button>
    </>}</footer>
  </dialog>;
}
