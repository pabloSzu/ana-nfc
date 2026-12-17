"use client";

// El estudio de impresión de un lote: a la izquierda las opciones, a la derecha las páginas tal
// como salen. Se imprime con el navegador ("Guardar como PDF" para llevar a la imprenta).
//  · Tarjetas: 5 diseños (card-designs.tsx), varios tamaños, frente y dorso, en dos formatos:
//     - Hoja A4 (o A3): varias por hoja, para imprimir en casa. Los dorsos van espejados en su hoja: al
//       imprimir doble faz (girando por el lado largo) cada dorso cae detrás de su frente.
//     - Una por página: cada cara en su página, con 2 mm de sangrado y marcas de corte. Es como
//       la piden las imprentas (ellas arman las planchas) y como se importa en Canva.
//  · QR de las chapitas: el tamaño en mm se elige según la chapita.
// Las opciones generales quedan guardadas en esta compu; lo de cada unidad (nombre, animal y color)
// se guarda en la chapita misma (actions.ts), así no se pierde ni lo pisa otra pestaña.
import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LuPrinter, LuUpload } from "react-icons/lu";
import { tagCutContourSvg } from "@/lib/pet-tags";
import { CardBack, CardFront, DESIGN_ANIMAL, DESIGNS, FLAP_WIDTH, DESIGN_GROUPS, autoCardDesign, designClash, designLabel, designSays, isFlapCard, unit, unitNumber, type CardAnimal, type CardLayout, type DesignId } from "./card-designs";
import { cleanTagPrint, isCat, isGenericCharacterId, TagBack, TagFront, isLightTagColor, TAG_CATS, TAG_CHARACTERS, TAG_COLORS, TAG_CUSTOM, TAG_DOGS, TAG_GENERIC, tagCharacterFor, type TagCharacterChoice, type TagCharacterId, type TagPrint, type VectorQr } from "./tag-face";
import { addTagsToBatch, changePrintWorkflow, saveTagPrint, saveTagPrints, setTagPrintFailed } from "./actions";
import { TAG_SETUP_KEYS, type PrintWorkflow, type PrintWorkflowAction } from "./print-workflow";
import { ArtEditor } from "./art-editor";
import TagDesigner, { DrawingLayer } from "./tag-designer";
import { versionForBatch, frontForArt, type BatchFront, type CustomArt, type FrontEdit } from "./custom-art";
import CharacterPicker, { Face } from "./character-picker";
import { qrImage, vectorQr } from "./qr-vector";
import { vectorizeBackgrounds } from "./vector-backgrounds";
import { cardSizeOptions, packCards, sizeHints } from "./card-pack";

// Lo que manda el servidor (solo los links) y lo que usa el estudio (con los QR ya armados acá).
export type PrintSource = { id: string; number: number; code: string; activationUrl: string; tagUrl: string; print: TagPrint; printFailed: boolean };
export type PrintItem = { id: string; number: number; code: string; activationQr: string; tagQr: VectorQr; print: TagPrint; printFailed: boolean };
// Por link: al sumar chapitas ("Completar hoja") solo se arman los QR nuevos.
const qrCache = new Map<string, { activationQr: string; tagQr: VectorQr }>();
const withQr = ({ activationUrl, tagUrl, ...item }: PrintSource): PrintItem => {
  const key = `${activationUrl}\n${tagUrl}`;
  let qr = qrCache.get(key);
  if (!qr) { qr = { activationQr: activationUrl ? qrImage(activationUrl) : "", tagQr: vectorQr(tagUrl) }; qrCache.set(key, qr); }
  return { ...item, ...qr };
};
type Mode = "cards" | "qr";
type Settings = {
  design: DesignId;
  cardLayout: CardLayout;
  flapWidth: number;
  flapHeight: number;
  flapFresh: boolean;
  cardScale: number;
  size: string;
  width: number;
  height: number;
  sides: "both" | "front";
  output: "sheet" | "single";
  cutLines: boolean;
  tagCutGuides: boolean;
  qrSize: number;
  qrColor: string;
  tagSides: "both" | "front" | "back";
  tagOutput: "pairs" | "duplex";
  tagLayoutVersion: number;
  tagCharacter: TagCharacterChoice;
  tagNames: Record<string, string>;
  tagCharacters: Record<string, TagCharacterId>;
  tagColors: Record<string, string>;
  tagEdits: Record<string, FrontEdit>;
  tagArt: Record<string, CustomArt>;
  tagCards: Record<string, DesignId>;
  cardMatch: boolean;
  tagHole: boolean;
  tagLayout: "v1" | "v2" | "v3" | "v4";
  tagFront: BatchFront;
  paper: Paper;
};

const DEFAULTS: Settings = { design: "playful", cardLayout: "flap-a", flapWidth: 85, flapHeight: 55, flapFresh: false, cardScale: 100, size: "85x55", width: 85, height: 55, sides: "front", output: "sheet", cutLines: true, tagCutGuides: true, qrSize: 30, qrColor: "mix", tagSides: "both", tagOutput: "pairs", tagLayoutVersion: 2, tagCharacter: "mix", tagNames: {}, tagCharacters: {}, tagColors: {}, tagCards: {}, tagArt: {}, tagEdits: {}, cardMatch: true, tagHole: false, paper: "A4", tagLayout: "v3", tagFront: "brand" };
const MIX_COLORS = ["blue", "violet", "pink", "orange", "green"];
const STORAGE_KEY = "bionfc-print-settings";
// Lo de cada unidad no va al navegador: viene de la base (PrintItem.print).
const UNIT_KEYS = ["tagNames", "tagCharacters", "tagColors", "tagCards", "tagArt", "tagEdits"];
const prefsOf = (value: Settings) => Object.fromEntries(Object.entries(value).filter(([key]) => !UNIT_KEYS.includes(key)));
const unitsOf = (entries: { id: string; print: TagPrint }[]) => ({
  tagNames: Object.fromEntries(entries.filter((entry) => entry.print.name).map((entry) => [entry.id, entry.print.name!])),
  tagCharacters: Object.fromEntries(entries.filter((entry) => entry.print.character).map((entry) => [entry.id, entry.print.character!])) as Record<string, TagCharacterId>,
  tagColors: Object.fromEntries(entries.filter((entry) => entry.print.color).map((entry) => [entry.id, entry.print.color!])),
  tagEdits: Object.fromEntries(entries.filter(entry => entry.print.front).map(entry => [entry.id, entry.print.front!])),
  tagArt: Object.fromEntries(entries.filter(entry => entry.print.art).map(entry => [entry.id, entry.print.art!])),
  tagCards: Object.fromEntries(entries.filter((entry) => entry.print.card).map((entry) => [entry.id, entry.print.card!])) as Record<string, DesignId>,
});
// Hoja A4 (o A3, para imprenta o impresora grande) con 7 mm de margen (casi todas las impresoras
// dejan ~5 mm sin imprimir): así en A4 entran
// 10 tarjetas personales por hoja, como en las planchas de imprenta.
const PAPERS = { A4: { width: 210, height: 297 }, A3: { width: 297, height: 420 } } as const;
type Paper = keyof typeof PAPERS;
const PAGE_MARGIN = 7;
// Los cuatro diseños de la chapita (cambia el dorso; el frente es el mismo). Cada uno con su color,
// para que se note a simple vista cuál está elegido.
const LAYOUTS = [
  { value: "v3", label: "Diseño 1", hint: "NFC a la izquierda + QR más grande · recomendado" },
  { value: "v1", label: "Diseño 2", hint: "QR con el texto al lado" },
  { value: "v2", label: "Diseño 3", hint: "QR + dibujo del celu" },
  { value: "v4", label: "Diseño 4", hint: "QR izquierdo + textos alineados" },
] as const;
// Una por página: 2 mm de sangrado y 6 mm alrededor para las marcas de corte.
const BLEED = 2;
const MARKS = 6;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));

// Las 8 rayitas de las marcas de corte: siguen las líneas donde se corta, por fuera del sangrado.
function CropMarks({ width, height }: { width: number; height: number }) {
  const left = MARKS + BLEED;
  const top = MARKS + BLEED;
  const length = MARKS - 1;
  const line = (style: CSSProperties, key: string) => <span key={key} className="ps-mark" style={style} />;
  return <>{[top, top + height].flatMap((y) => [
    line({ left: 0, top: `${y}mm`, width: `${length}mm`, height: ".2mm" }, `l${y}`),
    line({ right: 0, top: `${y}mm`, width: `${length}mm`, height: ".2mm" }, `r${y}`),
  ]).concat([left, left + width].flatMap((x) => [
    line({ top: 0, left: `${x}mm`, width: ".2mm", height: `${length}mm` }, `t${x}`),
    line({ bottom: 0, left: `${x}mm`, width: ".2mm", height: `${length}mm` }, `b${x}`),
  ]))}</>;
}

// Pie de cada hoja, en el margen (fuera del corte): de qué lote es, qué unidades lleva y una línea
// de 50 mm para comprobar que se imprimió al 100% (con "Ajustar a la página" todo sale más chico y
// la chapita ya no entra en su base).
function SheetFoot({ batchName, page, pages, detail }: { batchName: string; page: number; pages: number; detail: string }) {
  return <footer className="ps-sheet-foot">
    <span>{[batchName, `Hoja ${page}/${pages}`, detail].filter(Boolean).join(" · ")}</span>
    <span className="ps-ruler"><i />Esta línea mide 50 mm</span>
  </footer>;
}

export default function PrintStudio({ batchId, batchName, items: sources, host, isLocal = false, initialMode, canMarkResults = true, workflow = null }: { batchId: string; batchName: string; items: PrintSource[]; host: string; isLocal?: boolean; initialMode: Mode; canMarkResults?: boolean; workflow?: PrintWorkflow | null }) {
  const allItems = useMemo(() => sources.map(withQr), [sources]);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [failedIds, setFailedIds] = useState<Set<string>>(() => new Set(sources.filter((item) => item.printFailed).map((item) => item.id)));
  const [showFailedOnly, setShowFailedOnly] = useState(false);
  const [showPendingOnly, setShowPendingOnly] = useState(false);
  const [cardExcluded, setCardExcluded] = useState<Set<string>>(() => new Set());
  const [cardOverrides, setCardOverrides] = useState<Set<string>>(() => new Set());
  const [manufacturingSaving, setManufacturingSaving] = useState(false);
  const frontKey = STORAGE_KEY + ":front:" + batchId;
  function savePrefs(value: Settings) {
    try {
      const prefs = prefsOf(value);
      delete prefs.tagFront;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      if (!workflow?.setup) localStorage.setItem(frontKey, value.tagFront);
    } catch {}
  }
  const locked = Boolean(workflow?.setup);
  // Los lotes ya impresos conservan las medidas con las que se fabricaron.
  const frontVersion = versionForBatch(workflow?.setup);
  const pendingIds = useMemo(() => new Set(workflow?.reopenedIds ?? []), [workflow]);
  useEffect(() => { setFailedIds(new Set(sources.filter((item) => item.printFailed).map((item) => item.id))); }, [sources]);
  const items = useMemo(() => allItems.filter((item) => mode === "qr"
    ? (!showFailedOnly || failedIds.has(item.id)) && (!showPendingOnly || pendingIds.has(item.id))
    : !pendingIds.has(item.id) && (!failedIds.has(item.id) || cardOverrides.has(item.id)) && !cardExcluded.has(item.id)), [allItems, mode, showFailedOnly, showPendingOnly, pendingIds, failedIds, cardExcluded, cardOverrides]);
  const excludedCards = useMemo(() => allItems.filter((item) => !items.includes(item)), [allItems, items]);
  const [draftSettings, setSettings] = useState<Settings>(() => ({ ...DEFAULTS, ...unitsOf(allItems) }));
  const settings: Settings = { ...draftSettings, ...workflow?.setup, ...(mode === "cards" ? { paper: draftSettings.paper } : {}) };
  const [previewId, setPreviewId] = useState(items[0]?.id || "");
  // Las chapitas elegidas en la hoja: Ctrl suma o saca, Shift elige un rango y el recuadro del mouse
  // marca las que toca. Con más de una, el panel cambia el animal o el color de todas juntas.
  const [picked, setPicked] = useState<string[]>(() => (items[0] ? [items[0].id] : []));
  const router = useRouter();
  const [filling, setFilling] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [editorNotice, setEditorNotice] = useState<{ id: string; message: string } | null>(null);
  useEffect(() => {
    if (!items.length) { if (picked.length) setPicked([]); return; }
    if (!items.some((item) => picked.includes(item.id))) { setPicked([items[0].id]); setPreviewId(items[0].id); }
  }, [items, picked]);
  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  // Guarda una unidad en la chapita. Mientras se escribe el nombre, espera a que se deje de tipear.
  const saveUnit = (id: string, print: TagPrint, delay = 0) => {
    clearTimeout(saveTimers.current[id]);
    setSaveState("saving");
    saveTimers.current[id] = setTimeout(() => {
      saveTagPrint(batchId, id, cleanTagPrint(print)).then((ok) => setSaveState(ok ? "saved" : "error"), () => setSaveState("error"));
    }, delay);
  };
  // Si se cierra con algo sin guardar, el navegador pregunta antes.
  useEffect(() => {
    if (saveState !== "saving") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveState]);
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (stored && typeof stored === "object") {
        // Lo que versiones anteriores guardaban en el navegador por unidad pasa una sola vez a la
        // chapita (sólo si la chapita todavía no tiene nada elegido).
        const legacy = allItems.filter((item) => !Object.keys(item.print).length)
          .map((item) => ({ id: item.id, print: cleanTagPrint({ name: stored.tagNames?.[item.id], character: stored.tagCharacters?.[item.id], color: stored.tagColors?.[item.id] }) }))
          .filter((entry) => Object.keys(entry.print).length);
        for (const entry of legacy) saveUnit(entry.id, entry.print);
        const next = { ...DEFAULTS, ...stored, ...unitsOf([...allItems.filter((item) => Object.keys(item.print).length), ...legacy]) };
        // Un diseño guardado que ya no existe vuelve al primero.
        if (!DESIGNS.some((design) => design.id === next.design)) next.design = DEFAULTS.design;
        // "Diseño 1" (la clásica) quedó descartado por ahora: las guardadas vuelven a la solapa.
        if (!["flap-a", "flap-b"].includes(next.cardLayout)) next.cardLayout = DEFAULTS.cardLayout;
        next.sides = "front";
        // Primera apertura de la versión con escala: arranca en A4, como flujo normal de taller.
        // Después se respeta lo que la persona elija, incluida "Una por página" para imprenta.
        if (!("cardScale" in stored)) { next.cardScale = 100; next.output = "sheet"; next.paper = "A4"; }
        next.cardScale = clamp(Number(next.cardScale) || 100, 65, 100);
        next.tagFront = localStorage.getItem(frontKey) === "titled" ? "titled" : "brand";
        if (!LAYOUTS.some((layout) => layout.value === next.tagLayout)) next.tagLayout = DEFAULTS.tagLayout;
        // La versión anterior dejaba el modo espejado demasiado visible. Una sola vez migramos a
        // pares para armado; si después alguien activa doble faz a propósito, la elección se guarda.
        if (!stored.tagLayoutVersion || stored.tagLayoutVersion < DEFAULTS.tagLayoutVersion) {
          next.tagOutput = "pairs";
          next.tagSides = "both";
          next.tagLayoutVersion = DEFAULTS.tagLayoutVersion;
        }
        savePrefs(next);
        setSettings(next);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sólo al abrir el estudio
  }, []);
  // Deshacer / rehacer (como en el editor de páginas): cada cambio guarda cómo estaba todo antes.
  // burst junta en un solo paso lo que llega seguido del mismo control (tipear un nombre, arrastrar
  // el selector de color o el tamaño), así Ctrl+Z no va letra por letra.
  const history = useRef<{ past: Settings[]; future: Settings[]; burst: { key: string; at: number } | null }>({ past: [], future: [], burst: null });
  const [historySize, setHistorySize] = useState({ past: 0, future: 0 });
  const syncHistory = () => setHistorySize({ past: history.current.past.length, future: history.current.future.length });
  const update = (patch: Partial<Settings>, burst?: string) => {
    const log = history.current, now = Date.now();
    const joined = burst && log.burst?.key === burst && now - log.burst.at < 1500;
    if (!joined) { log.past.push(settings); if (log.past.length > 100) log.past.shift(); }
    log.burst = burst ? { key: burst, at: now } : null;
    log.future = [];
    syncHistory();
    setSettings((current) => {
      const next = { ...current, ...patch };
      savePrefs(next);
      return next;
    });
  };
  // Lo de cada unidad también está en la base: al deshacer se vuelve a guardar lo que cambió (y lo
  // que tenía un guardado esperando, para que ese guardado viejo no pise lo restaurado).
  const unitPrint = (value: Settings, id: string): TagPrint => cleanTagPrint({ name: value.tagNames[id], character: value.tagCharacters[id], color: value.tagColors[id], front: value.tagEdits[id], art: value.tagArt[id], card: value.tagCards[id] });
  // Evitar que varios dibujos juntos excedan el límite del pedido.
  const saveGroups = async (units: { id: string; print: TagPrint }[]) => {
    const hasSvg = (unit: { print: TagPrint }) => !!(unit.print.art || unit.print.front?.pawPair?.svg);
    const plain = units.filter(unit => !hasSvg(unit));
    const requests = units.filter(hasSvg).map(unit => saveTagPrint(batchId, unit.id, unit.print));
    if (plain.length) requests.push(saveTagPrints(batchId, plain));
    return (await Promise.all(requests)).every(Boolean);
  };
  const manyPending = useRef<string[]>([]);
  const restore = (target: Settings) => {
    const changed = allItems.filter((item) => JSON.stringify(unitPrint(settings, item.id)) !== JSON.stringify(unitPrint(target, item.id))).map((item) => item.id);
    const pending = [...Object.keys(saveTimers.current).filter((key) => key !== "many"), ...manyPending.current];
    for (const timer of Object.values(saveTimers.current)) clearTimeout(timer);
    saveTimers.current = {};
    manyPending.current = [];
    const ids = [...new Set([...changed, ...pending])].filter((id) => allItems.some((item) => item.id === id));
    setSettings(target);
    savePrefs(target);
    setEditorNotice(null);
    if (ids.length) {
      setSaveState("saving");
      saveGroups(ids.map((id) => ({ id, print: unitPrint(target, id) }))).then((ok) => setSaveState(ok ? "saved" : "error"), () => setSaveState("error"));
    }
    flashCards(changed);
  };
  const undo = () => {
    if (locked) return;
    const log = history.current, previous = log.past.pop();
    if (!previous) return;
    log.future.push(settings);
    log.burst = null;
    restore(previous);
    syncHistory();
  };
  const redo = () => {
    if (locked) return;
    const log = history.current, next = log.future.pop();
    if (!next) return;
    log.past.push(settings);
    log.burst = null;
    restore(next);
    syncHistory();
  };
  const undoRef = useRef({ undo, redo });
  useEffect(() => { undoRef.current = { undo, redo }; });
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      // En un campo de texto, Ctrl+Z deshace el texto (lo normal); con un cartel abierto, nada.
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']") || document.querySelector(".ps-modal, dialog[open]")) return;
      event.preventDefault();
      if (key === "y" || event.shiftKey) undoRef.current.redo(); else undoRef.current.undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // La tarjeta se escala entera: textos, QR, solapa y adornos conservan exactamente su proporción.
  // La base abierta es 115×55 mm (85 mm cerrada + 30 mm de solapa).
  const secureCard = settings.cardLayout !== "classic";
  const cardScalePercent = clamp(settings.cardScale, 65, 100);
  const cardRatio = cardScalePercent / 100;
  const flapClosed = { width: 85, height: 55 };
  const width = secureCard ? (flapClosed.width + FLAP_WIDTH) * cardRatio : clamp(settings.width, 40, 190) * cardRatio;
  const height = secureCard ? flapClosed.height * cardRatio : clamp(settings.height, 30, 270) * cardRatio;
  // La chapita entera (el círculo), en mm. El QR vectorial de 25×25 módulos permite llegar a
  // 26 mm; por debajo los módulos quedan demasiado chicos para impresión doméstica confiable.
  const qrSize = clamp(settings.qrSize, 26, 45);
  const single = mode === "cards" && settings.output === "single";
  const paper: Paper = settings.paper in PAPERS ? settings.paper : "A4";
  const layoutLabel = LAYOUTS.find((layout) => layout.value === settings.tagLayout)?.label || LAYOUTS[0].label;
  const frontStyle: BatchFront = frontVersion >= 5 && settings.tagFront === "titled" ? "titled" : "brand";
  const PAGE = { ...PAPERS[paper], margin: PAGE_MARGIN };

  // Cuántas entran por hoja.
  const cardGap = 2;
  const cardCols = Math.max(1, Math.floor((PAGE.width - PAGE.margin * 2 + cardGap) / (width + cardGap)));
  // Un encaje matemáticamente exacto (100% da cinco filas al milímetro) no deja tolerancia de
  // corte ni lugar real al pie de control. Un centésimo evita ese caso límite: 100%=4, 84%=10,
  // 70%=14 en A4.
  const cardRows = Math.max(1, Math.floor((PAGE.height - PAGE.margin * 2 + cardGap - .01) / (height + cardGap)));
  // Las tarjetitas se acomodan para que entren las más posibles, girando algunas si suma (card-pack.ts).
  const cardArea = { width: PAGE.width - PAGE.margin * 2, height: PAGE.height - PAGE.margin * 2 };
  const cardSlots = packCards(cardArea.width, cardArea.height, width, height, cardGap);
  const perCardPage = Math.max(1, cardSlots.length);
  // Para cada cantidad por hoja, la tarjeta más grande con la que entra.
  // Con el tamaño elegido a mano: hasta dónde agrandarla sin perder ninguna y con cuánto entran más.
  const sizeHint = useMemo(() => sizeHints(PAGE.width - PAGE.margin * 2, PAGE.height - PAGE.margin * 2, 85 + FLAP_WIDTH, 55, 2, cardScalePercent), [PAGE.width, PAGE.height, PAGE.margin, cardScalePercent]);
  const sizeOptions = useMemo(() => cardSizeOptions(PAGE.width - PAGE.margin * 2, PAGE.height - PAGE.margin * 2, 85 + FLAP_WIDTH, 55, 2), [PAGE.width, PAGE.height, PAGE.margin]);
  // Bien juntas para no gastar hojas (2 mm entre una y otra para cortar).
  const qrGap = 2;
  const qrCell = qrSize;
  const qrCols = Math.max(1, Math.floor((PAGE.width - PAGE.margin * 2 + qrGap) / (qrSize + qrGap)));
  const qrRows = Math.max(1, Math.floor((PAGE.height - PAGE.margin * 2 + qrGap) / (qrCell + qrGap)));
  const perQrPage = qrCols * qrRows;
  // Formato recomendado: cada frente queda al lado de su dorso en la misma hoja.
  const pairInnerGap = 3;
  const pairGap = 3;
  const pairWidth = qrSize * 2 + pairInnerGap;
  const pairCols = Math.max(1, Math.floor((PAGE.width - PAGE.margin * 2 + pairGap) / (pairWidth + pairGap)));
  const pairRows = Math.max(1, Math.floor((PAGE.height - PAGE.margin * 2 + pairGap) / (qrSize + pairGap)));
  const perPairPage = pairCols * pairRows;

  const chunks = <T,>(list: T[], size: number) => Array.from({ length: Math.ceil(list.length / size) }, (_, index) => list.slice(index * size, index * size + size));
  const cardPages = chunks(items, perCardPage);
  const qrPages = chunks(items, perQrPage);
  const pairPages = chunks(items, perPairPage);
  const cardBoth = !secureCard && settings.sides === "both";
  const faces = cardBoth ? 2 : 1;
  const tagFaces = settings.tagSides === "both" ? 2 : 1;
  const pageCount = mode === "qr"
    ? settings.tagSides === "both" && settings.tagOutput === "pairs" ? pairPages.length : qrPages.length * tagFaces
    : single ? items.length * faces : cardPages.length * faces;

  const cardScale = cardRatio;
  const cardStyle = { width: `${width}mm`, height: `${height}mm`, fontSize: `${cardScale}mm` };
  // Con sangrado la tarjeta crece 2 mm por lado (el fondo sigue por debajo) y el contenido queda
  // en la medida final.
  const bleedStyle = { width: `${width + BLEED * 2}mm`, height: `${height + BLEED * 2}mm`, borderWidth: `${BLEED}mm`, fontSize: `${cardScale}mm` };
  const singlePage = { width: width + (BLEED + MARKS) * 2, height: height + (BLEED + MARKS) * 2 };
  const gridStyle = (cols: number, cellWidth: number, gap: number) => ({ gridTemplateColumns: `repeat(${cols}, ${cellWidth}mm)`, gap: `${gap}mm` });
  const printOf = (id: string, patch: TagPrint): TagPrint => ({ name: settings.tagNames[id], character: settings.tagCharacters[id], color: settings.tagColors[id], front: settings.tagEdits[id], art: settings.tagArt[id], card: settings.tagCards[id], ...patch });
  const tagBackDesign = (layout: Settings["tagLayout"]) => layout === "v2" ? "v2" : layout === "v3" ? "v3" : layout === "v4" ? "v4" : "classic";
  const setTagName = (id: string, name: string) => {
    const cleanName = name.slice(0, 14);
    const tagNames = { ...settings.tagNames, [id]: cleanName };
    if (!settings.tagArt[id] && cleanName.trim() && isGenericCharacterId(settings.tagCharacters[id] || "")) {
      const tagCharacters = { ...settings.tagCharacters };
      delete tagCharacters[id];
      update({ tagNames, tagCharacters }, `name:${id}`);
      saveUnit(id, printOf(id, { name: cleanName, character: undefined }), 700);
      setEditorNotice({ id, message: "Agregaste un nombre: cambiamos el diseño genérico por uno compatible." });
      return;
    }
    setEditorNotice(null);
    update({ tagNames }, `name:${id}`);
    saveUnit(id, printOf(id, { name: cleanName }), 700);
  };
  const setTagCharacter = (id: string, character: string) => {
    const next = { ...settings.tagCharacters };
    if (!character) delete next[id];
    else next[id] = character as TagCharacterId;
    update({ tagCharacters: next });
    saveUnit(id, printOf(id, { character: next[id] }));
    setEditorNotice(null);
  };
  const setGenericCharacter = (id: string, character: TagCharacterId) => {
    const previousName = settings.tagNames[id]?.trim();
    const tagNames = { ...settings.tagNames }; delete tagNames[id];
    const tagCharacters = { ...settings.tagCharacters, [id]: character };
    update({ tagNames, tagCharacters });
    saveUnit(id, printOf(id, { character, name: undefined }));
    setEditorNotice({ id, message: previousName ? `Quitamos “${previousName}” y aplicamos el diseño genérico.` : "Diseño genérico aplicado." });
  };
  // delay: el selector de color libre manda un cambio por cada movimiento; se guarda al soltar.
  const setTagColor = (id: string, color: string, delay = 0) => {
    const next = { ...settings.tagColors };
    if (!color) delete next[id];
    else next[id] = color;
    update({ tagColors: next }, delay ? `color:${id}` : undefined);
    saveUnit(id, printOf(id, { color: next[id] }), delay);
  };
  // Lo automático sale del N° de unidad (no del orden en la lista): así no cambia cuando se
  // activa otra chapita del lote y se reimprime.
  const characterOf = (item: PrintItem) => {
    const chosen = settings.tagCharacters[item.id];
    return chosen && (!settings.tagNames[item.id]?.trim() || !isGenericCharacterId(chosen))
      ? chosen
      : tagCharacterFor(settings.tagCharacter, item.number - 1);
  };
  const automaticColor = (item: PrintItem) => settings.qrColor === "mix" ? MIX_COLORS[(item.number - 1) % MIX_COLORS.length] : settings.qrColor;
  const colorOf = (item: PrintItem) => settings.tagColors[item.id] || automaticColor(item);
  // El estilo de la tarjeta de cada unidad: el fijado a mano o el automático según su animal.
  const animalOf = (item: PrintItem): CardAnimal => {
    const id = characterOf(item);
    if (isCat(id)) return "cat";
    const character = TAG_CHARACTERS.find((entry) => entry.id === id) as { generic?: unknown } | undefined;
    return character?.generic === "symbol" ? "other" : "dog";
  };
  const autoCardOf = (item: PrintItem) => autoCardDesign(settings.design, animalOf(item), settings.cardMatch);
  const cardDesignOf = (item: PrintItem) => settings.tagCards[item.id] || autoCardOf(item);
  const setTagCard = (id: string, card: DesignId | "") => {
    const next = { ...settings.tagCards };
    if (!card) delete next[id];
    else next[id] = card;
    update({ tagCards: next });
    saveUnit(id, printOf(id, { card: next[id] }));
  };
  // Un estilo de otro animal ("¡Miau!" para un perro): se puede, pero su botoncito queda en naranja.
  const clashOf = (item: PrintItem, card: DesignId) => designClash(card, animalOf(item));
  // Elegir el mismo estilo que le da la regla es volver a la regla: "estilo propio" es sólo el distinto.
  // Si el estilo es del otro animal ("¡Miau!" para un perro), pregunta antes.
  const chooseCard = (item: PrintItem, card: DesignId) => {
    const apply = () => setTagCard(item.id, card === autoCardOf(item) ? "" : card);
    if (!clashOf(item, card)) return apply();
    const cat = animalOf(item) === "cat";
    setAsk({
      title: `Esta chapita es de ${cat ? "gato 🐱" : "perro 🐶"}`,
      text: `${designLabel(card)} es de ${cat ? "perritos" : "gatitos"}${designSays(card)}. ¿La querés igual para esta tarjeta?`,
      cancel: "Mejor no",
      actions: [{ label: `Sí, usar ${designLabel(card)}`, run: apply, main: true }],
    });
  };
  // El botoncito de estilo de cada tarjeta: uno abierto a la vez; se cierra tocando afuera o con Esc.
  const [stylePicker, setStylePicker] = useState<string | null>(null);
  // Confirmación (modal) y aviso de lo que cambió.
  const [ask, setAsk] = useState<{ title: string; text: string; cancel?: string; stack?: boolean; actions: { label: string; run: () => void; main?: boolean }[] } | null>(null);
  const [toast, setToast] = useState("");
  useEffect(() => {
    if (!stylePicker && !ask) return;
    const closeAll = () => { setStylePicker(null); setAsk(null); };
    const onKey = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape") closeAll(); };
    const onClick = () => setStylePicker(null);
    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("click", onClick); };
  }, [stylePicker, ask]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(timer);
  }, [toast]);
  const flashCards = (ids: string[]) => requestAnimationFrame(() => {
    for (const id of ids) document.querySelectorAll<HTMLElement>(`[data-card="${id}"]`).forEach((element) => {
      element.classList.remove("is-flash"); void element.offsetWidth; element.classList.add("is-flash");
    });
  });
  // El estilo de la barra lateral cambia TODAS las tarjetas (también las elegidas a mano). Si no
  // coincide con el animal de algunas chapitas (gatos con "¡Guau!" o perros con "¡Miau!"), antes
  // pregunta qué hacer con esas. Avisa cómo quedó y hace brillar las tarjetas.
  const ownCards = items.filter((item) => settings.tagCards[item.id]);
  const applyStyle = (design: DesignId, match: boolean) => {
    update({ design, cardMatch: match, tagCards: {} });
    for (const item of ownCards) saveUnit(item.id, printOf(item.id, { card: undefined }));
    const result = DESIGNS.map((entry) => [entry.label, items.filter((item) => autoCardDesign(design, animalOf(item), match) === entry.id).length] as const).filter(([, count]) => count);
    setToast(`Listo, cambiaron todas: ${result.map(([label, count]) => `${count} ${label}`).join(" · ")}.`);
    flashCards(items.map((item) => item.id));
  };
  const pickStyle = (design: DesignId) => {
    const clashing = items.filter((item) => designClash(design, animalOf(item)));
    if (!clashing.length) return applyStyle(design, settings.cardMatch);
    const cats = DESIGN_ANIMAL[design] === "dog";
    const other: DesignId = cats ? "kitty" : "paws";
    const count = clashing.length;
    setAsk({
      title: `Hay ${count === 1 ? `1 chapita de ${cats ? "gato 🐱" : "perro 🐶"}` : `${count} chapitas de ${cats ? "gato 🐱" : "perro 🐶"}`}`,
      text: `${designLabel(design)} es de ${cats ? "perritos" : "gatitos"}${designSays(design)}. ¿Qué hacemos con ${count === 1 ? "esa tarjeta" : "esas tarjetas"}?`,
      actions: [
        { label: `${designLabel(design)} en todas`, run: () => applyStyle(design, false) },
        { label: `${cats ? "Gatitos" : "Perritos"} con ${designLabel(other)}`, run: () => applyStyle(design, true), main: true },
      ],
    });
  };
  // Para la nota de la barra lateral: cuántas tarjetas cambia la regla del animal.
  const matched = settings.cardMatch ? items.filter((item) => !settings.tagCards[item.id] && designClash(settings.design, animalOf(item))) : [];
  const styleCount = DESIGNS.map((design) => [design.label, items.filter((item) => cardDesignOf(item) === design.id).length] as const).filter(([, count]) => count);
  // "Ver su chapita" / "Ver su tarjeta" sobre cada unidad (en la elegida y al pasar el mouse).
  const partnerButton = (item: PrintItem) => <button type="button" className="ps-tool-partner" onClick={(event) => { event.stopPropagation(); selectItem(item.id); showPartner(); }}>
    {mode === "qr" ? "Ver su tarjeta" : "Ver su chapita"} <i aria-hidden="true">→</i>
  </button>;
  const styleChip = (item: PrintItem) => {
    const own = settings.tagCards[item.id];
    const current = cardDesignOf(item);
    const clash = clashOf(item, current);
    const open = stylePicker === item.id;
    return <div className={`ps-style${open ? " is-open" : ""}${own ? " is-own" : ""}`} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
      <div className="ps-style-row">
        <button type="button" className={`ps-style-chip${own ? ` is-${own}` : ""}${clash ? " is-clash" : ""}`} aria-expanded={open} aria-label={`Estilo de esta tarjeta: ${designLabel(current)}. Cambiar`} onClick={() => { selectItem(item.id); setStylePicker(open ? null : item.id); }}>
          {clash ? <b aria-hidden="true">!</b> : <span aria-hidden="true">🎨</span>}{designLabel(current)}<i aria-hidden="true">▾</i>
        </button>
        {partnerButton(item)}
      </div>
      {open && <div className="ps-style-menu">
        {clash && <p className="ps-style-warn">Esta chapita es de {animalOf(item) === "cat" ? "gato" : "perro"}.</p>}
        {DESIGN_GROUPS.map(([title, ids]) => <div key={title}><small>{title}</small>{ids.map((id) => <button key={id} type="button" className={current === id ? "is-on" : ""} onClick={() => { chooseCard(item, id); setStylePicker(null); }}><span className={`ps-style-dot is-${id}`} />{designLabel(id)}{current === id && <em>✓</em>}</button>)}</div>)}
        {own && <button type="button" className="ps-style-reset" onClick={() => { setTagCard(item.id, ""); setStylePicker(null); }}>↺ Como las demás <span>({designLabel(autoCardOf(item))})</span></button>}
      </div>}
    </div>;
  };
  const previewItem = items.find((item) => item.id === previewId) || items[0];
  const range = (from: string, to: string) => {
    const a = items.findIndex((item) => item.id === from), b = items.findIndex((item) => item.id === to);
    if (a < 0 || b < 0) return [to];
    return items.slice(Math.min(a, b), Math.max(a, b) + 1).map((item) => item.id);
  };
  const selectItem = (id: string, event?: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => {
    if (event?.shiftKey && previewId) { setPicked(range(previewId, id)); return; }
    if (event?.ctrlKey || event?.metaKey) {
      setPicked((current) => current.includes(id) ? (current.length > 1 ? current.filter((other) => other !== id) : current) : [...current, id]);
      setPreviewId(id);
      return;
    }
    setPicked([id]);
    setPreviewId(id);
  };
  const isPicked = (id: string) => picked.includes(id);
  const inOrder = (ids: Iterable<string>) => { const set = new Set(ids); return items.filter((item) => set.has(item.id)).map((item) => item.id); };
  // Recuadro con el mouse, como en el escritorio: se arrastra desde cualquier lado de las hojas (sobre
  // una chapita también) y queda elegido todo lo que toca. Con Ctrl se suma a lo que ya había.
  // Hasta que el mouse se mueve unos píxeles es un clic común. Cerca del borde de la ventana, baja o sube solo.
  // Rendimiento: mientras se arrastra no se redibuja nada con React. El recuadro se mueve directo en
  // la página, las tocadas se marcan con una clase y las posiciones se miden una sola vez al empezar.
  // Al soltar se aplica la selección (un solo dibujo).
  const sheetsRef = useRef<HTMLElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  type BandTarget = { id: string; elements: HTMLElement[]; boxes: { left: number; top: number; right: number; bottom: number }[] };
  const band = useRef<{ x: number; y: number; sx: number; sy: number; cx: number; cy: number; base: string[]; active: boolean; targets: BandTarget[]; hits: Set<string> } | null>(null);
  const justBanded = useRef(false);
  const startBand = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0 || event.shiftKey) return;
    if ((event.target as HTMLElement).closest(".ps-tools, .ps-style, .ps-page-actions, .ps-sheet-row, .ps-tag-overview, a, input, select")) return;
    const area = sheetsRef.current;
    if (!area) return;
    const rect = area.getBoundingClientRect();
    band.current = { x: event.clientX - rect.left, y: event.clientY - rect.top, sx: event.clientX, sy: event.clientY, cx: event.clientX, cy: event.clientY, base: event.ctrlKey || event.metaKey ? picked : [], active: false, targets: [], hits: new Set() };
  };
  useEffect(() => {
    let frame = 0, queued = 0;
    // Dónde está cada chapita, relativo a las hojas (no cambia al desplazarse: se mueven juntas).
    const measure = (area: HTMLElement): BandTarget[] => {
      const rect = area.getBoundingClientRect();
      const byId = new Map<string, BandTarget>();
      area.querySelectorAll<HTMLElement>("[data-pick]").forEach((element) => {
        const id = element.dataset.pick!, r = element.getBoundingClientRect();
        const target = byId.get(id) || { id, elements: [], boxes: [] };
        target.elements.push(element);
        target.boxes.push({ left: r.left - rect.left, top: r.top - rect.top, right: r.right - rect.left, bottom: r.bottom - rect.top });
        byId.set(id, target);
      });
      return [...byId.values()];
    };
    const paint = () => {
      queued = 0;
      const current = band.current, area = sheetsRef.current, box = bandRef.current;
      if (!current?.active || !area || !box) return;
      const rect = area.getBoundingClientRect();
      const x2 = current.cx - rect.left, y2 = current.cy - rect.top;
      const left = Math.min(current.x, x2), top = Math.min(current.y, y2), right = Math.max(current.x, x2), bottom = Math.max(current.y, y2);
      box.style.transform = `translate(${left}px, ${top}px)`;
      box.style.width = `${right - left}px`;
      box.style.height = `${bottom - top}px`;
      // Solo se tocan las clases de las que cambiaron.
      for (const target of current.targets) {
        const hit = target.boxes.some((b) => b.left < right && b.right > left && b.top < bottom && b.bottom > top);
        if (hit === current.hits.has(target.id)) continue;
        if (hit) current.hits.add(target.id); else current.hits.delete(target.id);
        for (const element of target.elements) element.classList.toggle("is-band-hit", hit);
      }
    };
    const schedule = () => { if (!queued) queued = requestAnimationFrame(paint); };
    // Cerca del borde de la ventana se desplaza solo, más rápido cuanto más cerca.
    const scroll = () => {
      const current = band.current;
      if (!current?.active) { frame = 0; return; }
      const scroller = sheetsRef.current?.closest(".admin-shell-frame") || document.scrollingElement;
      const edge = 60, height = window.innerHeight;
      const step = current.cy < edge ? -Math.ceil((edge - current.cy) / 3) : current.cy > height - edge ? Math.ceil((current.cy - (height - edge)) / 3) : 0;
      if (step && scroller) { scroller.scrollBy(0, step); schedule(); }
      frame = requestAnimationFrame(scroll);
    };
    const move = (event: globalThis.PointerEvent) => {
      const current = band.current;
      if (!current) return;
      current.cx = event.clientX; current.cy = event.clientY;
      if (!current.active) {
        if (Math.hypot(event.clientX - current.sx, event.clientY - current.sy) < 6) return;
        const area = sheetsRef.current;
        if (!area) return;
        current.active = true;
        current.targets = measure(area);
        window.getSelection()?.removeAllRanges();
        area.classList.add("is-banding");
        if (!current.base.length) area.classList.add("is-band-fresh");
        if (bandRef.current) bandRef.current.hidden = false;
      }
      schedule();
      if (!frame) frame = requestAnimationFrame(scroll);
    };
    const up = () => {
      const current = band.current;
      band.current = null;
      cancelAnimationFrame(frame); frame = 0;
      cancelAnimationFrame(queued); queued = 0;
      if (!current?.active) return;
      sheetsRef.current?.classList.remove("is-banding", "is-band-fresh");
      if (bandRef.current) bandRef.current.hidden = true;
      for (const target of current.targets) for (const element of target.elements) element.classList.remove("is-band-hit");
      const next = inOrderRef.current([...current.base, ...current.hits]);
      if (next.length) { setPicked(next); setPreviewId(current.hits.size ? inOrderRef.current(current.hits)[0] : next[0]); }
      // El clic que llega después de soltar no tiene que cambiar lo elegido con el recuadro.
      justBanded.current = true;
      setTimeout(() => { justBanded.current = false; }, 0);
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); cancelAnimationFrame(frame); cancelAnimationFrame(queued); };
  }, []);
  // Imprimir con los dibujos en vector (en pantalla van los PNG, ver `vector` en tag-face.tsx):
  // primero se bajan y procesan los SVG que usa la hoja, después se cambia a vector y recién ahí se
  // abre la impresión. Al cerrarla vuelve a los PNG. Ctrl+P hace lo mismo que el botón.
  const [printArt, setPrintArt] = useState(false);
  const [preparingPrint, setPreparingPrint] = useState(false);
  // Antes esperaba solo dos cuadros después del cambio: con muchas chapitas la impresión se abría
  // con dibujos a medio cargar y "Guardar como PDF" los sacaba vacíos. Ahora espera el "load" de
  // cada uno (con un tope de 90 s por si alguno no llega) y muestra el avance en el botón.
  const printLabel = useRef<HTMLSpanElement>(null);
  const printing = useRef(false);
  const printNow = async () => {
    if (printing.current) return;
    printing.current = true;
    setPreparingPrint(true);
    // Los dibujos de la hoja que van a cambiar a vector. Se escucha antes de cambiarlos.
    const targets = [...(sheetsRef.current?.querySelectorAll<SVGImageElement>(".ps-page image") || [])].filter((image) => /^\/pet-tags\/.*\.png$/.test(image.getAttribute("href") || ""));
    let done = 0;
    const show = () => { if (printLabel.current) printLabel.current.textContent = `Preparando la impresión… ${done} de ${targets.length}`; };
    show();
    const ready = Promise.all(targets.map((image) => new Promise<void>((resolve) => {
      const finish = () => { image.removeEventListener("load", finish); image.removeEventListener("error", finish); done++; show(); resolve(); };
      image.addEventListener("load", finish);
      image.addEventListener("error", finish);
    })));
    flushSync(() => setPrintArt(true));
    // Tarjetitas: los fondos con mosaico, en vector (vector-backgrounds.ts). Se deshace al cerrar.
    restoreBackgrounds.current();
    restoreBackgrounds.current = vectorizeBackgrounds(sheetsRef.current);
    // Los que no cambiaron (no estaban en la hoja impresa) no van a avisar: se dan por listos.
    for (const image of targets) if (!(image.getAttribute("href") || "").includes("/vector/")) image.dispatchEvent(new Event("load"));
    await Promise.race([ready, new Promise((resolve) => setTimeout(resolve, 90000))]);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await new Promise((resolve) => setTimeout(resolve, 300));
    setPreparingPrint(false);
    printing.current = false;
    window.print();
  };
  const restoreBackgrounds = useRef<() => void>(() => {});
  const printRef = useRef(printNow);
  useEffect(() => { printRef.current = printNow; });
  useEffect(() => {
    const key = (event: globalThis.KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "p") { event.preventDefault(); if (!document.querySelector(".td-dialog[open]")) printRef.current(); } };
    // Si igual se imprime por otro lado (menú del navegador), al menos se cambia a vector.
    const before = () => { flushSync(() => setPrintArt(true)); restoreBackgrounds.current(); restoreBackgrounds.current = vectorizeBackgrounds(sheetsRef.current); };
    const after = () => { setPrintArt(false); restoreBackgrounds.current(); restoreBackgrounds.current = () => {}; };
    window.addEventListener("keydown", key);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); };
  }, []);
  const inOrderRef = useRef(inOrder);
  useEffect(() => { inOrderRef.current = inOrder; });
  const [editing, setEditing] = useState<string | null>(null);
  const editingItem = items.find(item => item.id === editing);
  const canEdit = (id: string) => mode === "qr" && (!locked || pendingIds.has(id));
  const openDesigner = (id: string) => {
    if (canEdit(id)) setEditing(id);
  };
  const applyDesign = (id: string, print: TagPrint) => {
    const changed = cleanTagPrint(print);
    function assign<T>(values: Record<string, T>, value?: T) {
      const result = { ...values };
      if (value === undefined) delete result[id]; else result[id] = value;
      return result;
    }
    update({
      tagNames: assign(settings.tagNames, changed.name),
      tagCharacters: assign(settings.tagCharacters, changed.character),
      tagColors: assign(settings.tagColors, changed.color),
      tagArt: assign(settings.tagArt, changed.art),
      tagEdits: assign(settings.tagEdits, changed.front),
    });
    saveUnit(id, changed);
    setEditorNotice(null);
    setEditing(null);
  };
  const [copyId, setCopyId] = useState("");
  const duplicateDesign = async (print: TagPrint) => {
    const result = await addTagsToBatch(batchId, 1, "", print);
    if (!result.ok || !result.createdId) throw new Error(result.error || "No se pudo crear la copia.");
    setShowFailedOnly(false);
    setShowPendingOnly(false);
    setEditing(null);
    setCopyId(result.createdId);
    setToast("Copia agregada al final del lote con QR y código propios.");
    router.refresh();
  };
  const pickProps = (id: string) => ({
    "data-pick": id,
    onClick: (event: MouseEvent<HTMLElement>) => { if (justBanded.current) return; selectItem(id, event); if (!event.shiftKey && !event.ctrlKey && !event.metaKey) openDesigner(id); },
  });
  // Arriba de cada hoja: elegirla entera y, en la última si quedó con lugares, completarla.
  // Se elige con qué llenarla: lo automático del lote o un genérico para todas. Las nuevas quedan
  // elegidas, para seguir cambiándoles lo que haga falta.
  const fillSheet = (count: number) => {
    const add = (character: TagCharacterId | "", label: string) => () => {
      setFilling(true);
      addTagsToBatch(batchId, count, character)
        .then((result) => { if (result.ok) { pickFresh.current = true; setToast(`Listo: ${count} ${count === 1 ? "chapita nueva" : "chapitas nuevas"}${label} en el lote. Quedaron elegidas.`); router.refresh(); } else setToast(result.error || "No se pudieron agregar."); })
        .catch(() => setToast("No se pudieron agregar. Revisá la conexión."))
        .finally(() => setFilling(false));
    };
    setAsk({
      title: `¿Agregar ${count} ${count === 1 ? "chapita" : "chapitas"} al lote?`,
      stack: true,
      text: "Así la hoja sale completa y no se desperdicia. Se crean de stock (sin nombre), cada una con su código de activación y su QR, numeradas después de las que ya tiene el lote. ¿Con qué dibujo?",
      actions: [
        { label: "Como el lote (automático)", run: add("", ""), main: true },
        { label: "🐶 Genérico perro", run: add("generic-dog-front", " con perrito genérico") },
        { label: "🐱 Genérico gato", run: add("generic-cat-front", " con gatito genérico") },
        { label: "🐾 Patita", run: add("generic-paw", " con patita") },
      ],
    });
  };
  // Las que llegan nuevas (después de "Completar hoja"): se suma lo que traen de la base, también al
  // historial (así deshacer no les borra el dibujo) y, si las acabamos de crear, quedan elegidas.
  const knownIds = useRef(new Set(allItems.map((item) => item.id)));
  const pickFresh = useRef(false);
  useEffect(() => {
    const fresh = allItems.filter((item) => !knownIds.current.has(item.id));
    if (!fresh.length) return;
    for (const item of fresh) knownIds.current.add(item.id);
    const units = unitsOf(fresh);
    const merge = (value: Settings): Settings => ({ ...value, tagNames: { ...value.tagNames, ...units.tagNames }, tagCharacters: { ...value.tagCharacters, ...units.tagCharacters }, tagColors: { ...value.tagColors, ...units.tagColors }, tagEdits: { ...value.tagEdits, ...units.tagEdits }, tagArt: { ...value.tagArt, ...units.tagArt }, tagCards: { ...value.tagCards, ...units.tagCards } });
    history.current.past = history.current.past.map(merge);
    history.current.future = history.current.future.map(merge);
    setSettings(merge);
    if (pickFresh.current) { pickFresh.current = false; setPicked(fresh.map((item) => item.id)); setPreviewId(fresh[0].id); }
  }, [allItems]);
  const pageTools = (page: PrintItem[], index: number, total: number, capacity: number) => <div key={`tools-${index}`} className="ps-page-actions">
    <span>Hoja {index + 1}{page.length < capacity ? ` · ${page.length} de ${capacity}` : ""}</span>
    <button type="button" onClick={() => { setPicked(page.map((item) => item.id)); setPreviewId(page[0].id); }}>Elegir toda la hoja</button>
    {!locked && items.length === allItems.length && index === total - 1 && page.length < capacity && <button type="button" className="is-fill" disabled={filling} onClick={() => fillSheet(capacity - page.length)}>{filling ? "Agregando…" : `Completar hoja · +${capacity - page.length}`}</button>}
  </div>;
  // "Ver su tarjeta" / "Ver su chapita": la unidad elegida es la misma en las dos pestañas; se
  // cambia de pestaña y, ya dibujada, se lleva a la vista y brilla un momento.
  const [jump, setJump] = useState(0);
  useEffect(() => {
    if (!copyId || !items.some(item => item.id === copyId)) return;
    setPicked([copyId]);
    setPreviewId(copyId);
    setCopyId("");
    setJump(count => count + 1);
  }, [copyId, items]);
  const showPartner = () => { setMode(mode === "qr" ? "cards" : "qr"); setJump((count) => count + 1); };
  useEffect(() => {
    if (!jump) return;
    const frame = requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(".ps-sheets .ps-page .is-selected, .ps-sheets .ps-single.is-selected");
      if (!target) return;
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.classList.remove("is-flash"); void target.offsetWidth; target.classList.add("is-flash");
    });
    return () => cancelAnimationFrame(frame);
  }, [jump]);
  const stepUnit = (step: number) => {
    const index = previewItem ? items.indexOf(previewItem) : 0;
    const next = items[(index + step + items.length) % items.length];
    if (!next) return;
    selectItem(next.id);
    setJump((count) => count + 1);
  };
  const selectItemFromKeyboard = (event: KeyboardEvent<HTMLElement>, id: string) => {
    if (event.key === "Enter" || event.key === " ") {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      selectItem(id);
      openDesigner(id);
    }
  };
  const pickedItems = items.filter((item) => picked.includes(item.id));
  const multi = pickedItems.length > 1;
  const pickedIds = pickedItems.map((item) => item.id);
  const pendingItems = allItems.filter((item) => pendingIds.has(item.id));
  const editableSelection = !locked || (pickedIds.length > 0 && pickedIds.every((id) => pendingIds.has(id)));
  const workflowBusy = manufacturingSaving || filling || preparingPrint || saveState === "saving";
  const changeStage = async (action: PrintWorkflowAction, ids: string[] = []) => {
    if (workflowBusy) return;
    setManufacturingSaving(true);
    const setup = action === "print_tags" ? Object.fromEntries(TAG_SETUP_KEYS.map((key) => [key, settings[key]])) : undefined;
    const ok = await changePrintWorkflow(batchId, action, ids, setup).catch(() => false);
    setManufacturingSaving(false);
    if (!ok) {
      setToast("No se pudo actualizar el estado de impresión. Recargá el lote e intentá de nuevo.");
      return;
    }
    setToast("Estado de impresión guardado.");
  };
  const confirmPrinted = () => setAsk({
    title: "¿Ya imprimiste las chapitas?",
    text: "Se guardará el diseño actual del lote. Podrás marcar fallas, reimprimir y reabrir unidades puntuales para corregirlas.",
    actions: [{ label: "Marcar chapitas como impresas", main: true, run: () => void changeStage("print_tags") }],
  });
  const markPrintResult = async (failed: boolean) => {
    if (!pickedIds.length || manufacturingSaving) return;
    const ids = [...pickedIds];
    const previous = new Set(failedIds);
    const next = new Set(previous);
    for (const id of ids) failed ? next.add(id) : next.delete(id);
    setFailedIds(next);
    if (failed) setCardOverrides((current) => { const clean = new Set(current); ids.forEach((id) => clean.delete(id)); return clean; });
    setManufacturingSaving(true);
    const ok = await setTagPrintFailed(batchId, ids, failed).catch(() => false);
    setManufacturingSaving(false);
    if (!ok) { setFailedIds(previous); setToast("No se pudo guardar el resultado. Revisá la conexión."); return; }
    setToast(failed
      ? `${ids.length === 1 ? "Chapita marcada" : `${ids.length} chapitas marcadas`} para reimprimir.`
      : `${ids.length === 1 ? "Chapita lista" : `${ids.length} chapitas listas`}.`);
  };
  const excludePickedCards = () => {
    if (!pickedIds.length) return;
    setCardExcluded((current) => new Set([...current, ...pickedIds]));
    setPicked([]);
  };
  const restoreCard = (id: string) => {
    setCardExcluded((current) => { const next = new Set(current); next.delete(id); return next; });
    if (failedIds.has(id)) setCardOverrides((current) => new Set([...current, id]));
    setPicked([id]);
    setPreviewId(id);
  };
  // El valor que tienen todas las elegidas, o "" si no coinciden.
  const shared = (values: Record<string, string>) => { const first = values[pickedIds[0]] || ""; return pickedIds.every((id) => (values[id] || "") === first) ? first : ""; };
  const pickedNamed = pickedIds.filter((id) => settings.tagNames[id]?.trim());
  const pickedStock = pickedIds.filter((id) => !settings.tagNames[id]?.trim());
  const saveMany = (ids: string[], tagNames: Record<string, string>, tagCharacters: Record<string, TagCharacterId>, tagColors: Record<string, string>, delay = 0, tagArt = settings.tagArt, tagEdits = settings.tagEdits) => {
    const units = ids.map((id) => ({ id, print: cleanTagPrint({ name: tagNames[id], character: tagCharacters[id], color: tagColors[id], front: tagEdits[id], art: tagArt[id], card: settings.tagCards[id] }) }));
    clearTimeout(saveTimers.current.many);
    setSaveState("saving");
    manyPending.current = ids;
    saveTimers.current.many = setTimeout(() => {
      manyPending.current = [];
      saveGroups(units).then((ok) => setSaveState(ok ? "saved" : "error"), () => setSaveState("error"));
    }, delay);
  };
  // pick: el animal de cada una (por su lugar entre las elegidas, para las mezclas). dropNames: un
  // diseño genérico no lleva nombre, así que se lo saca (si se eligió eso en la pregunta).
  const setManyCharacter = (ids: string[], pick: (index: number) => TagCharacterId | "", dropNames = false) => {
    const tagCharacters = { ...settings.tagCharacters }, tagNames = { ...settings.tagNames };
    ids.forEach((id, index) => {
      const character = pick(index);
      if (character) tagCharacters[id] = character; else delete tagCharacters[id];
      if (dropNames) delete tagNames[id];
    });
    update({ tagCharacters, tagNames });
    saveMany(ids, tagNames, tagCharacters, settings.tagColors);
    flashCards(ids);
  };
  // Antes se perdía en silencio: un genérico en una chapita con nombre no se ve (characterOf). Ahora
  // pregunta qué hacer con las que tienen nombre.
  const chooseManyCharacter = (pick: (index: number) => TagCharacterId | "", generic: boolean) => {
    if (!generic || !pickedNamed.length) return setManyCharacter(pickedIds, pick);
    const count = pickedNamed.length;
    setAsk({
      title: count === 1 ? "Una de las elegidas tiene nombre" : `${count} de las elegidas tienen nombre`,
      text: `El diseño genérico va sin nombre. ¿Qué hacemos con ${count === 1 ? "esa" : "esas"}?`,
      actions: [
        ...(pickedStock.length ? [{ label: `Saltearlas (cambiar solo ${pickedStock.length === 1 ? "la de stock" : `las ${pickedStock.length} de stock`})`, run: () => setManyCharacter(pickedStock, pick), main: true }] : []),
        { label: count === 1 ? "Sacarle el nombre" : "Sacarles el nombre", run: () => setManyCharacter(pickedIds, pick, true), main: !pickedStock.length },
      ],
    });
  };

  const setManyColor = (pick: (index: number) => string, delay = 0) => {
    const tagColors = { ...settings.tagColors };
    pickedIds.forEach((id, index) => { const color = pick(index); if (color) tagColors[id] = color; else delete tagColors[id]; });
    update({ tagColors }, delay ? "many-color" : undefined);
    saveMany(pickedIds, settings.tagNames, settings.tagCharacters, tagColors, delay);
    if (!delay) flashCards(pickedIds);
  };
  // Nombres para varias de una: los de `names` van a las elegidas en orden, desde `from`. Sirve para
  // pegar una lista (un nombre por renglón) y para "Sacar los nombres". Como al escribir de a una, un
  // genérico no lleva nombre: a esas se les vuelve al animal automático.
  const setManyNames = (from: number, names: string[]) => {
    const ids = pickedIds.slice(from, from + names.length);
    const tagNames = { ...settings.tagNames }, tagCharacters = { ...settings.tagCharacters };
    ids.forEach((id, index) => {
      const name = names[index].slice(0, 14);
      if (name.trim()) { tagNames[id] = name; if (isGenericCharacterId(tagCharacters[id] || "")) delete tagCharacters[id]; } else delete tagNames[id];
    });
    update({ tagNames, tagCharacters });
    saveMany(ids, tagNames, tagCharacters, settings.tagColors);
    flashCards(ids);
  };
  const pasteNames = (from: number, event: ClipboardEvent<HTMLInputElement>) => {
    const names = event.clipboardData.getData("text").split(/\r?\n|\t/).map((name) => name.trim()).filter(Boolean);
    if (names.length < 2) return;
    event.preventDefault();
    setManyNames(from, names);
  };
  const resetMany = () => {
    const tagNames = { ...settings.tagNames }, tagCharacters = { ...settings.tagCharacters }, tagColors = { ...settings.tagColors };
    for (const id of pickedIds) { delete tagNames[id]; delete tagCharacters[id]; delete tagColors[id]; }
    const tagArt = { ...settings.tagArt };
    const tagEdits = { ...settings.tagEdits };
    for (const id of pickedIds) { delete tagArt[id]; delete tagEdits[id]; }
    update({ tagNames, tagCharacters, tagColors, tagArt, tagEdits });
    saveMany(pickedIds, tagNames, tagCharacters, tagColors, 0, tagArt, tagEdits);
    flashCards(pickedIds);
  };
  const panelRef = useRef<HTMLElement>(null);
  const openArt = () => {
    const panel = panelRef.current;
    panel?.querySelector(".ps-unit-nav")?.scrollIntoView({ block: "start" });
    panel?.querySelector<HTMLInputElement>(".ps-art .ps-art-upload input")?.click();
  };
  // Al pasar a varias, el panel baja solo hasta "2 · Personalizar unidades" (sin cambiar el orden de los pasos).
  useEffect(() => {
    const panel = panelRef.current, title = panel?.querySelector<HTMLElement>(".ps-personalize-title");
    if (!multi || !panel || !title) return;
    panel.scrollTo({ top: panel.scrollTop + title.getBoundingClientRect().top - panel.getBoundingClientRect().top - 12, behavior: "smooth" });
  }, [multi]);
  const collapsePick = () => { const keep = previewItem?.id || pickedIds[0]; if (keep) setPicked([keep]); };
  const escRef = useRef(collapsePick);
  useEffect(() => { escRef.current = collapsePick; });
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape" && !document.querySelector(".ps-modal, dialog[open]")) escRef.current(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Atajos del panel para varias: genéricos (de a uno) y mezclas.
  const MIXES: { label: string; pick: (index: number) => TagCharacterId; generic?: boolean }[] = [
    { label: "🐶 Razas de perro", pick: (index) => TAG_DOGS[index % TAG_DOGS.length].id },
    { label: "🐱 Razas de gato", pick: (index) => TAG_CATS[index % TAG_CATS.length].id },
    { label: "🐶🐱 Perros y gatos", pick: (index) => tagCharacterFor("mix", index) },
    { label: "◉ Genéricos variados", pick: (index) => TAG_GENERIC[index % TAG_GENERIC.length].id, generic: true },
  ];
  const resetTag = (id: string) => {
    const tagNames = { ...settings.tagNames }; delete tagNames[id];
    const tagCharacters = { ...settings.tagCharacters }; delete tagCharacters[id];
    const tagColors = { ...settings.tagColors }; delete tagColors[id];
    const tagArt = { ...settings.tagArt }; delete tagArt[id];
    const tagEdits = { ...settings.tagEdits }; delete tagEdits[id];
    update({ tagNames, tagCharacters, tagColors, tagArt, tagEdits });
    saveUnit(id, settings.tagCards[id] ? { card: settings.tagCards[id] } : {});
    setEditorNotice(null);
  };
  const downloadSvg = (svg: string, filename: string) => {
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };
  const downloadQrSvg = (item: PrintItem) => {
    const margin = 4;
    const total = item.tagQr.modules + margin * 2;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#fff"/><path d="${item.tagQr.path}" transform="translate(${margin} ${margin})" fill="#1d1410"/></svg>`;
    downloadSvg(svg, `chapita-${unitNumber(item.number)}-qr.svg`);
  };
  const downloadCutContourSvg = () => {
    downloadSvg(tagCutContourSvg(qrSize), `corte-chapita-${qrSize}mm.svg`);
  };
  const tagArtwork = (item: PrintItem, side: "front" | "back", suffix: string) => <div className="ps-tag-ring">
    {side === "front"
      ? <TagFront frontVersion={frontVersion} design={frontStyle} front={settings.tagEdits[item.id]} custom={settings.tagArt[item.id]} id={`${item.id}-${suffix}-front`} diameter={qrSize} color={colorOf(item)} character={characterOf(item)} name={settings.tagNames[item.id] || ""} hole={settings.tagHole} vectorArt={printArt} />
      : <TagBack id={`${item.id}-${suffix}-back`} qr={item.tagQr} diameter={qrSize} color={colorOf(item)} design={tagBackDesign(settings.tagLayout)} hole={settings.tagHole} />}
    {settings.tagCutGuides && <svg className="ps-cut-contour" viewBox="0 0 100 100" width={`${qrSize}mm`} height={`${qrSize}mm`} overflow="visible" aria-hidden="true">
      <g id={`CUT_CONTOUR-${item.id}-${suffix}-${side}`} fill="none" stroke="#ff00ff" strokeWidth=".01mm">
        <circle cx="50" cy="50" r="50" />
      </g>
    </svg>}
  </div>;
  // Divs (no botones) porque adentro va el botón "Ver su tarjeta".
  const tagCell = (item: PrintItem, side: "front" | "back") => <div role="button" tabIndex={0} data-card={item.id} className={`ps-tag-cell ps-selectable${isPicked(item.id) ? " is-selected" : ""}${failedIds.has(item.id) ? " is-failed" : ""}${pendingIds.has(item.id) ? " is-pending" : ""}`} {...pickProps(item.id)} onKeyDown={(event) => selectItemFromKeyboard(event, item.id)} aria-label={`Seleccionar chapita con código ${item.code}${pendingIds.has(item.id) ? ", por imprimir" : ""}`}>
    <span className="ps-tools">{partnerButton(item)}</span>
    {tagArtwork(item, side, "sheet")}
  </div>;

  return <div className={`ps is-${paper.toLowerCase()}${multi ? " is-multi" : ""}`} style={{ "--page-w": `${PAGE.width}mm`, "--page-h": `${PAGE.height}mm` } as CSSProperties}>
    {/* eslint-disable-next-line @next/next/no-page-custom-font -- solo para esta hoja de impresión */}
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@800&family=Poppins:wght@600;700;800&display=swap" />
    {/* El tamaño de página depende del formato elegido. */}
    <style>{`@media print { @page { size: ${single ? `${singlePage.width}mm ${singlePage.height}mm` : paper}; margin: 0; } }`}</style>
    <aside ref={panelRef} className="ps-panel">
      <Link className="ps-back" href={`/admin/chapitas/${batchId}`}>← Volver al lote</Link>
      <h1>{batchName}</h1>
      <p className="ps-muted">{items.length} {items.length === 1 ? "chapita sin activar" : "chapitas sin activar"} · {pageCount} {pageCount === 1 ? "página" : "páginas"}</p>

      {isLocal && <p className="ps-local">Estás en desarrollo: estos QR y códigos apuntan a tu computadora ({host}). Para chapitas reales, imprimí desde el Admin de bionfc.com.</p>}

      {/* En el orden del trabajo: primero las chapitas (cada tarjeta sigue al animal de la suya) y después las tarjetas. */}
      <div className="ps-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={mode === "qr"} className={mode === "qr" ? "is-on" : ""} onClick={() => setMode("qr")}><b>1</b>Chapitas</button>
        <button type="button" role="tab" aria-selected={mode === "cards"} className={mode === "cards" ? "is-on" : ""} onClick={() => setMode("cards")}><b>2</b>Tarjetas</button>
      </div>

      {mode === "qr" && previewItem && <div className="ps-upload-entry" id="personalizar-mascota">
        {!editableSelection ? <small>Para subir una mascota personalizada, elegí la chapita impresa y tocá «Reabrir edición» en la hoja.</small>
          : multi ? <small>Elegí una sola chapita para subir una mascota personalizada.</small>
          : <>
            <button type="button" className="ps-upload-action" onClick={() => openDesigner(previewItem.id)}>Editar diseño{!locked && " o duplicar"}</button>
            <button type="button" className="ps-upload-action td-secondary" onClick={openArt}><LuUpload aria-hidden="true" />{settings.tagArt[previewItem.id] ? "Cambiar dibujo principal" : "Subir mascota personalizada"}</button>
            <small>SVG para la chapita {unitNumber(previewItem.number)} · Tocá otra en la hoja para cambiarla.</small>
          </>}
      </div>}
      {!canMarkResults && <p className="ps-local" role="status">Podés imprimir. Para marcar chapitas como «Salió mal» o «Salió bien», falta actualizar la base de datos.</p>}
      {workflow && <fieldset className="ps-group ps-workflow"><legend>Avance del lote</legend>
        <p><strong>Chapitas:</strong> {locked ? "Impresas · diseño bloqueado" : "Por imprimir"}{pendingItems.length > 0 && ` · ${pendingItems.length} por volver a imprimir`}</p>
        <p><strong>Tarjetas:</strong> {workflow.cardsPrintedCount ? `${workflow.cardsPrintedCount} marcadas como impresas` : "Por imprimir"}</p>
        {mode === "qr" && !locked && <button type="button" disabled={workflowBusy || !items.length || showFailedOnly || saveState === "error"} onClick={confirmPrinted}>Marcar chapitas como impresas</button>}
        {mode === "qr" && (pendingItems.length > 0 || showPendingOnly) && <button type="button" aria-pressed={showPendingOnly} onClick={() => { setShowFailedOnly(false); setShowPendingOnly(!showPendingOnly); }}>{showPendingOnly ? "Ver todo el lote" : "Solo las pendientes de corrección"}</button>}
        {mode === "cards" && locked && <div className="ps-workflow-actions">
          <button type="button" disabled={workflowBusy || !items.length} onClick={() => void changeStage("print_cards", items.map((item) => item.id))}>Marcar {items.length} como impresas</button>
          {workflow.cardsPrintedCount && <button type="button" disabled={workflowBusy} onClick={() => void changeStage("reopen_cards")}>Volver a pendiente</button>}
        </div>}
      </fieldset>}
      {mode === "qr" && canMarkResults && <fieldset className="ps-group ps-result-filter"><legend>Resultado de impresión</legend>
        <div><span><b>{failedIds.size}</b> {failedIds.size === 1 ? "salió mal" : "salieron mal"}</span><button type="button" className={showFailedOnly ? "is-on" : ""} disabled={!failedIds.size && !showFailedOnly} onClick={() => { setShowPendingOnly(false); setShowFailedOnly(!showFailedOnly); }}>{showFailedOnly ? "Ver todo el lote" : "Solo las que salieron mal"}</button></div>
        <small>Elegí una o varias en la hoja y marcá el resultado desde la barra superior.</small>
      </fieldset>}

      {mode === "cards" ? <>
        <p className="ps-flow-note">🐾 Cada tarjeta sigue al animal de su chapita: si cambiás una chapita, su tarjeta se actualiza sola. <b>Imprimí las tarjetas cuando las chapitas estén listas.</b></p>
        <div className="ps-stage-title"><span>1</span><div><strong>Diseño de tarjetas</strong><small>Elegí formato, estilo y tamaño.</small></div></div>
        <fieldset className="ps-group"><legend>Formato de tarjeta</legend>
          {secureCard && <div className="ps-tag-styles ps-flap-variants">
            {([["flap-a", "A · Tapa limpia"], ["flap-b", "B · Pasos a la vista"]] as const).map(([value, label]) => <button key={value} type="button" className={settings.cardLayout === value ? "is-on" : ""} onClick={() => update({ cardLayout: value, sides: "front" })}>{label}</button>)}
          </div>}
          {secureCard && <div className="ps-tag-styles ps-flap-variants">
            {([[false, "Aspecto original"], [true, "Aspecto nuevo ✨"]] as const).map(([value, label]) => <button key={label} type="button" className={settings.flapFresh === value ? "is-on" : ""} onClick={() => update({ flapFresh: value })}>{label}</button>)}
          </div>}
          {isFlapCard(settings.cardLayout) && <p className="ps-fold-note"><b>Armado:</b> doblá la solapa hacia adelante por la línea punteada (tapa el QR) y cerrala con un <b>calco redondo de ~16 mm</b> sobre su borde, mitad sobre la tapa. En pantalla te marco dónde va; no se imprime.</p>}
        </fieldset>
        <fieldset className="ps-group"><legend>Estilo de las tarjetas</legend>
          {DESIGN_GROUPS.map(([title, ids]) => <div key={title} className="ps-design-group"><small>{title}</small><div className="ps-designs">{DESIGNS.filter((design) => ids.includes(design.id)).map((design) => <button key={design.id} type="button" className={settings.design === design.id ? "is-on" : ""} onClick={() => pickStyle(design.id)}>
            <span className="ps-swatch" style={{ background: design.swatch }} /><strong>{design.label}</strong><small>{design.hint}</small>
          </button>)}</div></div>)}
          {!!matched.length && <p className="ps-muted ps-style-note">{DESIGN_ANIMAL[settings.design] === "dog" ? `🐱 ${matched.length === 1 ? "El gatito va" : `Los ${matched.length} gatitos van`} con Michi.` : `🐶 ${matched.length === 1 ? "El perrito va" : `Los ${matched.length} perritos van`} con Patitas.`}</p>}
          <p className="ps-muted ps-style-note">Cambia todas las tarjetas. Para cambiar una sola, usá su botoncito 🎨 en la hoja.</p>
          {!!styleCount.length && <p className="ps-style-count">En este lote: {styleCount.map(([label, count]) => `${count} ${label}`).join(" · ")}</p>}
        </fieldset>
        <fieldset className="ps-group"><legend>Tamaño</legend>
          {/* Elegís cuántas por hoja y va la tarjeta más grande con la que entran; abajo, ajuste fino. */}
          <div className="ps-card-presets">{sizeOptions.map((option) => <button key={option.count} type="button" className={cardScalePercent === option.percent ? "is-on" : ""} onClick={() => update({ cardScale: option.percent })}>
            <strong>{option.count} por hoja</strong><small>{Math.round((85 + FLAP_WIDTH) * option.percent / 100)}×{Math.round(55 * option.percent / 100)} mm</small>
          </button>)}</div>
          <label className="ps-card-scale"><span><b>{cardScalePercent}%</b><small>Abierta {Math.round(width)} × {Math.round(height)} mm</small></span><input type="range" min={65} max={100} step={0.5} value={cardScalePercent} onChange={(event) => update({ cardScale: Number(event.target.value) }, "cardScale")} /></label>
          {/* La medida a mano: el ancho de la tarjeta abierta; el alto sigue la proporción. */}
          <label className="ps-card-mm">Ancho abierta<input type="number" key={cardScalePercent} min={75} max={115} step={0.5} defaultValue={Math.round(width * 2) / 2} onBlur={(event) => { const mm = Number(event.currentTarget.value); if (mm) update({ cardScale: clamp(Math.round(mm / (85 + FLAP_WIDTH) * 200) / 2, 65, 100) }); else event.currentTarget.value = String(Math.round(width * 2) / 2); }} onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} /><span>mm × {String(Math.round(height * 2) / 2).replace(".", ",")} mm de alto</span></label>
          <div className="ps-size-result"><strong>{perCardPage} por hoja {paper}</strong><small>{cardSlots.some((slot) => slot.rotated) ? "Algunas van giradas para que entren más. " : ""}El diseño, la solapa y el QR se achican juntos, sin deformarse.</small></div>
          {/* Si el tamaño desperdicia hoja: agrandarla sin perder ninguna, o achicarla para que entren más. */}
          {(sizeHint.grow || sizeHint.more) && <div className="ps-size-hints">
            {sizeHint.grow && <p><span>Podés agrandarla a <b>{Math.round((85 + FLAP_WIDTH) * sizeHint.grow / 100)}×{Math.round(55 * sizeHint.grow / 100)} mm</b> y siguen entrando {sizeHint.count}.</span><button type="button" onClick={() => update({ cardScale: sizeHint.grow! })}>Agrandar</button></p>}
            {sizeHint.more && <p><span>Achicándola a <b>{Math.round((85 + FLAP_WIDTH) * sizeHint.more.percent / 100)}×{Math.round(55 * sizeHint.more.percent / 100)} mm</b> entran {sizeHint.more.count}.</span><button type="button" onClick={() => update({ cardScale: sizeHint.more!.percent })}>Aplicar</button></p>}
          </div>}
          {cardScalePercent === 65 && <small className="ps-compact-note">Este es el mínimo recomendado para que el QR siga siendo confiable al imprimir.</small>}
        </fieldset>
        <fieldset className="ps-group"><legend>Formato</legend>
          <label className="ps-check"><input type="radio" checked={settings.output === "single"} onChange={() => update({ output: "single" })} />Una por página, con sangrado (imprenta o Canva)</label>
          <label className="ps-check"><input type="radio" checked={settings.output === "sheet"} onChange={() => update({ output: "sheet" })} />Hoja {paper}, {perCardPage} por hoja (imprimir en casa)</label>
        </fieldset>
      </> : <>
      {!locked && <>
      <div className="ps-stage-title"><span>1</span><div><strong>Diseño general</strong><small>Definí cómo se imprimen todas las chapitas.</small></div></div>
      <section className="ps-layouts ps-front-options" aria-label="Frente de todas las chapitas">
        <span className="ps-layouts-title">Frente</span>
        <div>{(["brand", "titled"] as const).map(style => {
          const on = frontStyle === style;
          return <button key={style} type="button" className={on ? "ps-layout is-on" : "ps-layout"} aria-pressed={on} onClick={() => update({ tagFront: style })}>
            {on && <em aria-hidden="true">✓ Elegido</em>}
            {previewItem && <span className="ps-layout-faces" aria-hidden="true">
              <TagFront frontVersion={frontVersion} design={style} front={settings.tagEdits[previewItem.id]} custom={settings.tagArt[previewItem.id]} id={`front-option-${style}`} diameter={qrSize} color={colorOf(previewItem)} character={characterOf(previewItem)} name={settings.tagNames[previewItem.id] || ""} hole={settings.tagHole} />
            </span>}
            <strong>{style === "brand" ? "Solo BioNFC" : "Chapita inteligente + BioNFC"}</strong>
          </button>;
        })}</div>
      </section>
      <section className="ps-layouts" aria-label="Dorso de todas las chapitas">
        <span className="ps-layouts-title">Dorso</span>
        <div>{LAYOUTS.map((layout, index) => {
          const on = settings.tagLayout === layout.value;
          return <button key={layout.value} type="button" className={`ps-layout is-${layout.value}${on ? " is-on" : ""}`} aria-pressed={on} onClick={() => update({ tagLayout: layout.value })}>
            {on && <em>✓ Elegido</em>}
            {previewItem && <span className="ps-layout-faces" aria-hidden="true">
              <TagBack id={`layout-${layout.value}-${previewItem.id}-back`} qr={previewItem.tagQr} diameter={qrSize} color={colorOf(previewItem)} design={tagBackDesign(layout.value)} />
            </span>}
            <strong><b>{index + 1}</b>{layout.label}</strong>
            <small>{layout.hint}</small>
          </button>;
        })}</div>
      </section>
      <fieldset className="ps-group"><legend>Impresión de chapitas</legend>
        <label>Tamaño (diámetro): <b>{qrSize} mm</b><input type="range" min={26} max={45} value={qrSize} onChange={(event) => update({ qrSize: Number(event.target.value) }, "qrSize")} /></label>
        {qrSize < 30 && <small className="ps-compact-note">Modo compacto: el contenido se mete dentro del margen de corte y el QR usa 25×25 módulos. No recomendamos bajar de 26 mm.</small>}
        <span className="ps-colors-label">Formato de hoja</span>
        <div className="ps-output-options">
          <button type="button" className={settings.tagOutput === "pairs" ? "is-on" : ""} onClick={() => update({ tagOutput: "pairs", tagSides: "both", tagLayoutVersion: 2 })}><strong>Pares para armado</strong><small>Frente y dorso juntos, en orden normal · recomendado</small></button>
        </div>
        <details className="ps-print-advanced">
          <summary>Impresión doble faz (avanzado){settings.tagOutput === "duplex" ? " · activa" : ""}</summary>
          <p>Sólo si imprimís directamente sobre material doble faz. Los dorsos deben salir espejados para coincidir al dar vuelta la hoja.</p>
          <button type="button" className={settings.tagOutput === "duplex" ? "is-on" : ""} onClick={() => update({ tagOutput: "duplex", tagLayoutVersion: 2 })}>Usar hojas para doble faz</button>
          {settings.tagOutput === "duplex" && <div className="ps-tag-styles">
            <button type="button" className={settings.tagSides === "both" ? "is-on" : ""} onClick={() => update({ tagSides: "both" })}>Ambas caras</button>
            <button type="button" className={settings.tagSides === "front" ? "is-on" : ""} onClick={() => update({ tagSides: "front" })}>Sólo frente</button>
            <button type="button" className={settings.tagSides === "back" ? "is-on" : ""} onClick={() => update({ tagSides: "back" })}>Sólo dorso</button>
          </div>}
        </details>
        <label className="ps-check"><input type="checkbox" checked={settings.tagHole} onChange={(event) => update({ tagHole: event.target.checked })} />Con agujero (marca un puntito para perforar)</label>
      </fieldset>

      <details className="ps-defaults">
        <summary>Diseño automático del lote</summary>
        <label>Animal
          <select value={settings.tagCharacter} onChange={(event) => update({ tagCharacter: event.target.value as TagCharacterChoice })}>
            <optgroup label="Mezcla">
              <option value="mix">Perros y gatos</option>
              <option value="mix-dogs">Sólo perros</option>
              <option value="mix-cats">Sólo gatos</option>
            </optgroup>
            <optgroup label="Todas iguales · perro">{TAG_DOGS.map((character) => <option key={character.id} value={character.id}>{character.label}</option>)}</optgroup>
            <optgroup label="Todas iguales · gato">{TAG_CATS.map((character) => <option key={character.id} value={character.id}>{character.label}</option>)}</optgroup>
            {!!TAG_CUSTOM.length && <optgroup label="Todas iguales · personalizado">{TAG_CUSTOM.map((character) => <option key={character.id} value={character.id}>{character.label}</option>)}</optgroup>}
          </select>
        </label>
        <span className="ps-colors-label">Colores</span>
        <div className="ps-colors">
          {TAG_COLORS.map((color) => <button key={color.id} type="button" className={settings.qrColor === color.id ? "is-on" : ""} onClick={() => update({ qrColor: color.id })} aria-label={color.label} title={color.label}><span style={{ background: color.value }} /></button>)}
          <label className={`ps-color-custom${settings.qrColor.startsWith("#") ? " is-on" : ""}`} title="Otro color">
            <span style={settings.qrColor.startsWith("#") ? { background: settings.qrColor } : undefined}>{settings.qrColor.startsWith("#") ? "" : "+"}</span>
            <input type="color" value={settings.qrColor.startsWith("#") ? settings.qrColor : "#3a7bd5"} onChange={(event) => update({ qrColor: event.target.value }, "qrColor")} aria-label="Elegir otro color" />
          </label>
        </div>
      </details>

      </>}
      {editableSelection && <>
      <div className="ps-stage-title ps-personalize-title"><span>2</span><div><strong>Personalizar unidades</strong><small>Tocá una chapita para editarla. Para varias: arrastrá un recuadro sobre la hoja (con Ctrl se suma), o Ctrl / Shift + clic.</small></div></div>
      <section className="ps-personalize" aria-label="Personalización por unidad">
        <div className="ps-personalize-head"><div><strong>{multi ? `Editando ${pickedItems.length} chapitas` : "Editando esta chapita"}</strong>{previewItem && !multi && <span className={settings.tagNames[previewItem.id]?.trim() ? "has-name" : "is-stock"}>{settings.tagNames[previewItem.id]?.trim() ? "Con nombre" : "Stock"}</span>}</div><small className={`ps-save is-${saveState}`}>{{ idle: "Se guarda automáticamente.", saving: "Guardando…", saved: "✓ Guardado en la chapita", error: "⚠ No se pudo guardar. Revisá la conexión." }[saveState]}</small></div>
        {/* La unidad se elige tocándola en la hoja; ‹ › pasa a la anterior o a la siguiente (y la muestra). */}
        {multi ? (() => {
          const sharedCharacter = shared(settings.tagCharacters) as TagCharacterId | "";
          const sameCharacter = new Set(pickedItems.map(characterOf)).size === 1;
          const sharedColor = shared(settings.tagColors);
          const sameColor = new Set(pickedItems.map(colorOf)).size === 1;
          const shown = pickedItems.slice(0, 18);
          return <div className="ps-unit-editor ps-multi-editor">
            <div className="ps-multi-summary">
              <p><b>{pickedItems.length} elegidas</b>{!!pickedNamed.length && <span> · {pickedNamed.length} con nombre</span>}{!!pickedNamed.length && !!pickedStock.length && <span> · {pickedStock.length} de stock</span>}</p>
              {pickedIds.some(id => settings.tagArt[id]) && <p className="ps-editor-notice">Los dibujos propios se conservan al cambiar la raza. Para quitarlos, editá cada chapita o restablecé la selección.</p>}
              <div className="ps-multi-faces" aria-label="Chapitas elegidas">
                {shown.map((item) => <button key={item.id} type="button" title={`${unit(item.number)}${settings.tagNames[item.id]?.trim() ? ` · ${settings.tagNames[item.id].trim()}` : ""} — editar solo esta`} onClick={() => selectItem(item.id)}><Face id={characterOf(item)} color={colorOf(item)} size={30} /></button>)}
                {pickedItems.length > shown.length && <span>+{pickedItems.length - shown.length}</span>}
              </div>
              <div className="ps-multi-actions">
                {!!pickedNamed.length && !!pickedStock.length && <button type="button" onClick={() => { setPicked(pickedStock); setPreviewId(pickedStock[0]); }}>Solo las de stock</button>}
                {pickedItems.length < items.length && <button type="button" onClick={() => { setPicked(items.map((item) => item.id)); setPreviewId(items[0].id); }}>Todas ({items.length})</button>}
                <button type="button" onClick={collapsePick}>Elegir solo una <kbd>Esc</kbd></button>
              </div>
            </div>
            <p className="ps-multi-note">Animal y color se aplican a las {pickedItems.length}; el nombre, a cada una. Si te equivocás: <b>Ctrl+Z</b>.</p>

            <span className="ps-editor-label">Nombres {!!pickedNamed.length && <em className="ps-mixed">· {pickedNamed.length} de {pickedItems.length}</em>}</span>
            <div className="ps-multi-names">
              <small>Enter pasa a la siguiente. Si pegás una lista (un nombre por renglón), se reparte en orden. Vacío = stock.</small>
              <ol>{pickedItems.map((item, index) => <li key={item.id}>
                <Face id={characterOf(item)} color={colorOf(item)} size={26} />
                <span>{unitNumber(item.number)}</span>
                <input data-name-row={index} value={settings.tagNames[item.id] || ""} maxLength={14} placeholder="Stock" aria-label={`Nombre de la ${unit(item.number)}`}
                  onChange={(event) => setTagName(item.id, event.target.value)}
                  onPaste={(event) => pasteNames(index, event)}
                  onKeyDown={(event) => { if (event.key !== "Enter") return; event.preventDefault(); document.querySelector<HTMLInputElement>(`[data-name-row="${index + 1}"]`)?.focus(); }} />
              </li>)}</ol>
              {!!pickedNamed.length && <button type="button" onClick={() => setManyNames(0, pickedIds.map(() => ""))}>Sacar los nombres ({pickedNamed.length})</button>}
            </div>

            <span className="ps-editor-label">Animal {!sameCharacter && <em className="ps-mixed">· varios</em>}</span>
            <div className="ps-quick-animals">
              <small>Genéricos (sin nombre)</small>
              <div className="ps-quick-faces">{TAG_GENERIC.map((character) => <button key={character.id} type="button" className={sharedCharacter === character.id ? "is-on" : ""} title={character.label} aria-label={character.label} onClick={() => chooseManyCharacter(() => character.id, true)}><Face id={character.id} color={sameColor ? colorOf(pickedItems[0]) : "blue"} size={38} /></button>)}</div>
              <small>Mezclas (una distinta cada una)</small>
              <div className="ps-quick-mixes">
                {MIXES.map((mix) => <button key={mix.label} type="button" onClick={() => chooseManyCharacter(mix.pick, Boolean(mix.generic))}>{mix.label}</button>)}
                <button type="button" className={pickedIds.every((id) => !settings.tagCharacters[id]) ? "is-on" : ""} onClick={() => chooseManyCharacter(() => "", false)}>Automático</button>
              </div>
              <small>O la misma raza para todas</small>
              <CharacterPicker value={sharedCharacter} auto={characterOf(pickedItems[0])} color={sameColor ? colorOf(pickedItems[0]) : "blue"} name="" mixed={!sameCharacter} onChange={(id) => chooseManyCharacter(() => id, isGenericCharacterId(id))} onChooseGeneric={(id) => chooseManyCharacter(() => id, true)} />
            </div>

            <span className="ps-editor-label">Color {!sameColor && <em className="ps-mixed">· varios</em>}</span>
            <div className="ps-colors ps-unit-colors">
              <button type="button" className={`ps-auto-color${pickedIds.every((id) => !settings.tagColors[id]) ? " is-on" : ""}`} onClick={() => setManyColor(() => "")} aria-label="Color automático" title="Color automático"><span className="is-auto">A</span><small>Auto</small></button>
              {TAG_COLORS.filter((color) => color.id !== "mix").map((color) => <button key={color.id} type="button" className={sharedColor === color.id ? "is-on" : ""} onClick={() => setManyColor(() => color.id)} aria-label={color.label} title={color.label}><span style={{ background: color.value }} /></button>)}
              {(() => {
                const custom = sharedColor.startsWith("#");
                return <label className={`ps-color-custom${custom ? " is-on" : ""}`} title="Otro color">
                  <span style={custom ? { background: sharedColor } : undefined}>{custom ? "" : "+"}</span>
                  <input type="color" value={custom ? sharedColor : "#3a7bd5"} onChange={(event) => { const value = event.target.value; setManyColor(() => value, 600); }} aria-label="Elegir otro color para las chapitas elegidas" />
                </label>;
              })()}
            </div>
            <button type="button" className="ps-mix-colors" onClick={() => setManyColor((index) => MIX_COLORS[index % MIX_COLORS.length])}><span style={{ background: TAG_COLORS[0].value }} />Mezcla de colores (una de cada)</button>
            <button type="button" className="ps-reset-unit" onClick={resetMany}>Restablecer estas {pickedItems.length}</button>
          </div>;
        })() : <>
        {previewItem && <div className="ps-unit-nav">
          <button type="button" onClick={() => stepUnit(-1)} aria-label="Chapita anterior" disabled={items.length < 2}>‹</button>
          <div><span style={{ background: TAG_COLORS.find((color) => color.id === colorOf(previewItem))?.value || colorOf(previewItem) }} /><b>{previewItem.code}</b><small>{unitNumber(previewItem.number)} · {items.indexOf(previewItem) + 1} de {items.length}</small></div>
          <button type="button" onClick={() => stepUnit(1)} aria-label="Chapita siguiente" disabled={items.length < 2}>›</button>
        </div>}
        {previewItem && <div className="ps-unit-editor">
          <label>Nombre <small>Opcional · vacío para stock</small><input value={settings.tagNames[previewItem.id] || ""} maxLength={14} placeholder="Ej: Luna" onChange={(event) => setTagName(previewItem.id, event.target.value)} /></label>
          {!!settings.tagNames[previewItem.id]?.trim() && <DrawingLayer frontVersion={frontVersion} key={`layer-${previewItem.id}`} art={settings.tagArt[previewItem.id]} front={settings.tagEdits[previewItem.id]} onChange={(front, sliding) => {
            const id = previewItem.id;
            update({ tagEdits: { ...settings.tagEdits, [id]: front } }, sliding ? "paws:" + id : undefined);
            saveUnit(id, printOf(id, { front }), sliding ? 500 : 0);
          }} />}
          <span className="ps-editor-label">Animal</span>
          {editorNotice?.id === previewItem.id && <p className="ps-editor-notice" role="status">{editorNotice.message}</p>}
          {!settings.tagArt[previewItem.id] && <CharacterPicker onUpload={openArt} value={settings.tagCharacters[previewItem.id] || ""} auto={tagCharacterFor(settings.tagCharacter, previewItem.number - 1)} color={colorOf(previewItem)} name={settings.tagNames[previewItem.id] || ""} onChange={(id) => setTagCharacter(previewItem.id, id)} onChooseGeneric={(id) => setGenericCharacter(previewItem.id, id)} />}
          <ArtEditor key={`art-${previewItem.id}`} art={settings.tagArt[previewItem.id]} named={!!settings.tagNames[previewItem.id]?.trim()} onChange={(art) => {
            const id = previewItem.id;
            const tagArt = { ...settings.tagArt };
            if (art) tagArt[id] = art; else delete tagArt[id];
            const adjusting = art && art.main === settings.tagArt[id]?.main && art.paws === settings.tagArt[id]?.paws;
            const front = frontForArt(settings.tagEdits[id], settings.tagArt[id], art);
            update({ tagArt, ...(front && front !== settings.tagEdits[id] ? { tagEdits: { ...settings.tagEdits, [id]: front } } : {}) }, adjusting ? "art:" + id : undefined);
            saveUnit(id, printOf(id, { art, front }), adjusting ? 500 : 0);
            setEditorNotice(null);
          }} />
          <span className="ps-editor-label">Color</span>
          <div className="ps-colors ps-unit-colors">
            <button type="button" className={`ps-auto-color${!settings.tagColors[previewItem.id] ? " is-on" : ""}`} onClick={() => setTagColor(previewItem.id, "")} aria-label="Color automático" title="Color automático"><span className="is-auto">A</span><small>Auto</small></button>
            {TAG_COLORS.filter((color) => color.id !== "mix").map((color) => <button key={color.id} type="button" className={settings.tagColors[previewItem.id] === color.id ? "is-on" : ""} onClick={() => setTagColor(previewItem.id, color.id)} aria-label={color.label} title={color.label}><span style={{ background: color.value }} /></button>)}
            {(() => {
              const own = settings.tagColors[previewItem.id] || "";
              const custom = own.startsWith("#");
              return <label className={`ps-color-custom${custom ? " is-on" : ""}`} title="Otro color">
                <span style={custom ? { background: own } : undefined}>{custom ? "" : "+"}</span>
                <input type="color" value={custom ? own : "#3a7bd5"} onChange={(event) => setTagColor(previewItem.id, event.target.value, 600)} aria-label="Elegir otro color para esta chapita" />
              </label>;
            })()}
          </div>
          {isLightTagColor(colorOf(previewItem)) && <small className="ps-light-note">Color claro: las letras van oscuras para que se lean.</small>}
          <button type="button" className="ps-download-qr" onClick={() => downloadQrSvg(previewItem)}>Descargar QR vectorial (.SVG)</button>
          <button type="button" className="ps-reset-unit" onClick={() => resetTag(previewItem.id)}>Restablecer esta unidad</button>
        </div>}
        </>}
      </section>
      </>}
      <small className="ps-muted">El dorso conserva siempre el diseño original y el QR público. El código privado va sólo en la tarjeta de activación.</small>
      </>}

      <div className="ps-stage-title"><span>{mode === "qr" ? 3 : 2}</span><div><strong>Preparar impresión</strong><small>Revisá hoja, corte y cantidad de páginas.</small></div></div>
      {!single && !(mode === "qr" && locked) && <fieldset className="ps-group"><legend>Hoja</legend>
        <div className="ps-tag-styles">
          {(Object.keys(PAPERS) as Paper[]).map((size) => <button key={size} type="button" className={paper === size ? "is-on" : ""} onClick={() => update({ paper: size })}>{size} · {PAPERS[size].width}×{PAPERS[size].height} mm</button>)}
        </div>
        <small className="ps-muted">{paper === "A3" ? "A3 entra el doble por hoja: para imprenta o impresora grande." : "A4 es la de cualquier impresora."} Al imprimir, elegí el mismo tamaño de papel.</small>
      </fieldset>}

      {!single && <fieldset className="ps-group"><legend>Corte</legend>
        {mode === "qr" ? <>
          <label className="ps-check"><input type="checkbox" disabled={locked} checked={settings.tagCutGuides} onChange={(event) => update({ tagCutGuides: event.target.checked })} />Contorno vectorial continuo (Corel/Adobe)</label>
          <button type="button" className="ps-cut-download" onClick={downloadCutContourSvg}>Descargar molde exacto de {qrSize} mm (.SVG)</button>
          <small className="ps-muted">El círculo magenta marca el diámetro final exacto; el color se extiende 1 mm afuera como sangrado. En Corel o Illustrator, asignale al trazo el spot/hairline que pida el taller (normalmente CutContour).</small>
        </> : <label className="ps-check"><input type="checkbox" checked={settings.cutLines} onChange={(event) => update({ cutLines: event.target.checked })} />Líneas de corte punteadas</label>}
      </fieldset>}

      <details className="ps-help-details">
        <summary>¿Cómo imprimir correctamente?</summary>
        <div className="ps-help">
          <span>Elegí <b>Guardar como PDF</b>, escala <b>100 %</b> (nunca “Ajustar”), márgenes <b>Ninguno</b> y activá <b>Gráficos de fondo</b>.</span>
          {single
            ? <span>Cada cara va en su página, a {width}×{height} mm con <b>2 mm de sangrado</b> y marcas de corte{cardBoth ? ", frente y dorso intercalados" : ""}.{secureCard ? " La línea interior es para doblar la solapa, no para cortar." : ""}</span>
            : cardBoth && mode === "cards" && <span>Doble faz: imprimí girando por el <b>lado largo</b>.</span>}
          {mode === "qr" && settings.tagOutput === "pairs" && <span>Cada unidad sale como <b>frente y dorso juntos</b>, lista para cortar y emparejar.</span>}
          {mode === "qr" && settings.tagOutput === "duplex" && settings.tagSides === "both" && <span>Los dorsos ya salen espejados. Imprimí doble faz girando por el lado largo.</span>}
          {mode === "qr" && <span>Al terminar, controlá cada chapita con <b>Verificar armado</b>.</span>}
          {mode === "cards" && <span className="is-warn">No compartas el PDF: contiene códigos de activación.</span>}
        </div>
      </details>

      <div className="ps-print-dock">
        <div className="ps-print-summary"><div><strong>{paper} · {items.length} {items.length === 1 ? "unidad" : "unidades"}</strong><small>{pageCount} {pageCount === 1 ? "página" : "páginas"}{mode === "qr" && settings.tagOutput === "pairs" ? " · frente y dorso juntos" : ""}</small></div>{mode === "cards" ? <span className="is-warn">Códigos privados</span> : <span className="is-ready">Listo para imprimir</span>}</div>
        <button type="button" className="btn full ps-print" onClick={printNow} disabled={!items.length || preparingPrint}><LuPrinter aria-hidden="true" /> <span ref={printLabel}>{preparingPrint ? "Preparando la impresión…" : "Imprimir o guardar PDF"}</span></button>
        {mode === "qr" && <button type="button" className="ps-next-step" onClick={() => setMode("cards")}>Siguiente: <b>2</b> Tarjetas <i aria-hidden="true">→</i></button>}
      </div>
    </aside>

    <main ref={sheetsRef} className={`ps-sheets${single ? " is-single" : ""}`} onPointerDown={startBand} onDragStart={(event) => event.preventDefault()}>
      {mode === "cards" && !!excludedCards.length && <section className="ps-card-excluded" aria-label={`No se imprimen ${excludedCards.length} tarjetas`}>
        <div><strong>No se imprimen ({excludedCards.length})</strong><small>Salieron mal o las apartaste. Tocá una para devolverla a la hoja.</small></div>
        <div>{excludedCards.map((item) => <button type="button" key={item.id} disabled={pendingIds.has(item.id)} onClick={() => restoreCard(item.id)}><Face id={characterOf(item)} color={colorOf(item)} size={28} /><span>{unitNumber(item.number)}</span><small>{pendingIds.has(item.id) ? "Chapita por imprimir" : failedIds.has(item.id) ? "Salió mal" : "Apartada"}</small></button>)}</div>
      </section>}
      {!!items.length && <div className="ps-sheet-row"><div className="ps-sheet-bar">
        <div className="ps-history">
          <button type="button" title="Deshacer (Ctrl+Z)" aria-label="Deshacer" disabled={locked || !historySize.past} onClick={undo}>↶<span>Deshacer</span></button>
          <button type="button" title="Rehacer (Ctrl+Y)" aria-label="Rehacer" disabled={locked || !historySize.future} onClick={redo}>↷<span>Rehacer</span></button>
        </div>
        {pickedItems.length ? <p><b>{pickedItems.length} {pickedItems.length === 1 ? "elegida" : "elegidas"}</b>
          {mode === "qr" ? canMarkResults && <><button type="button" className="is-bad" disabled={manufacturingSaving} onClick={() => markPrintResult(true)}>Salió mal</button><button type="button" className="is-good" disabled={manufacturingSaving} onClick={() => markPrintResult(false)}>Salió bien</button></> : <button type="button" className="is-bad" onClick={excludePickedCards}>No imprimir {pickedItems.length === 1 ? "esta" : "estas"}</button>}
          {mode === "qr" && locked && (editableSelection
            ? <button type="button" disabled={workflowBusy || saveState === "error"} onClick={() => void changeStage("print_units", pickedIds)}>Marcar selección impresa</button>
            : <button type="button" disabled={workflowBusy} onClick={() => setAsk({
              title: "¿Reabrir la edición de la selección?",
              text: "Las chapitas seleccionadas quedarán pendientes de imprimir y sus tarjetas se apartarán hasta que vuelvas a marcarlas como impresas.",
              actions: [{ label: "Reabrir edición", main: true, run: () => void changeStage("reopen_units", pickedIds) }],
            })}>Reabrir edición</button>)}
          {multi && <button type="button" onClick={collapsePick}>Soltar <kbd>Esc</kbd></button>}
        </p> : <p className="ps-sheet-tip">Arrastrá sobre la hoja para elegir varias</p>}
      </div></div>}
      <div ref={bandRef} className="ps-band" hidden />
      {!items.length && <p className="ps-empty">{mode === "cards" ? "No quedaron tarjetas para imprimir." : showPendingOnly ? "No hay chapitas pendientes de corrección." : showFailedOnly ? "No hay chapitas marcadas para reimprimir." : "No hay chapitas sin activar para imprimir en este lote."}</p>}
      {mode === "qr" && previewItem && <section className="ps-tag-overview" aria-label={`Vista del código ${previewItem.code}`}>
        <div className="ps-tag-overview-head"><div><small>VISTA PREVIA</small><h2>{unit(previewItem.number)} · {previewItem.code}</h2></div><div className="ps-overview-side"><span>{settings.tagNames[previewItem.id]?.trim() || "Sin nombre · stock"}</span><button type="button" className="ps-partner" onClick={showPartner}>Ver su tarjeta <i aria-hidden="true">→</i></button></div></div>
        <div className="ps-tag-overview-pair">
          <figure><button className="td-preview" type="button" disabled={!canEdit(previewItem.id)} onClick={() => { selectItem(previewItem.id); openDesigner(previewItem.id); }}><TagFront frontVersion={frontVersion} design={frontStyle} front={settings.tagEdits[previewItem.id]} custom={settings.tagArt[previewItem.id]} id={`preview-${previewItem.id}-front`} diameter={60} color={colorOf(previewItem)} character={characterOf(previewItem)} name={settings.tagNames[previewItem.id] || ""} hole={settings.tagHole} /></button><figcaption>{canEdit(previewItem.id) ? "Editar frente · Duplicar" : "Frente"}</figcaption></figure>
          <figure><TagBack id={`preview-${previewItem.id}-back`} qr={previewItem.tagQr} diameter={60} color={colorOf(previewItem)} design={tagBackDesign(settings.tagLayout)} hole={settings.tagHole} /><figcaption>Dorso · {layoutLabel}</figcaption></figure>
        </div>
      </section>}
      {single ? items.flatMap((item) => [
        <section key={`${item.id}-f`} className={`ps-single ps-selectable${isPicked(item.id) ? " is-selected" : ""}`} style={{ width: `${singlePage.width}mm`, height: `${singlePage.height}mm` }} aria-label={`Seleccionar tarjeta con código ${item.code}: frente`} role="button" tabIndex={0} data-card={item.id} {...pickProps(item.id)} onKeyDown={(event) => selectItemFromKeyboard(event, item.id)}>
          {styleChip(item)}
          <CardFront design={cardDesignOf(item)} layout={settings.cardLayout} item={item} host={host} style={bleedStyle} bleed closed={flapClosed} fresh={settings.flapFresh} />
          <CropMarks width={width} height={height} />
        </section>,
        ...(cardBoth ? [<section key={`${item.id}-b`} className={`ps-single ps-selectable${isPicked(item.id) ? " is-selected" : ""}`} style={{ width: `${singlePage.width}mm`, height: `${singlePage.height}mm` }} aria-label={`Seleccionar tarjeta con código ${item.code}: dorso`} role="button" tabIndex={0} {...pickProps(item.id)} onKeyDown={(event) => selectItemFromKeyboard(event, item.id)}>
          <CardBack design={cardDesignOf(item)} layout={settings.cardLayout} host={host} style={bleedStyle} bleed />
          <CropMarks width={width} height={height} />
        </section>] : []),
      ]) : mode === "cards" ? cardPages.map((page, pageIndex) => <div key={pageIndex} className="ps-pair">
        {pageTools(page, pageIndex, cardPages.length, perCardPage)}
        <section className="ps-page" aria-label={`Hoja ${pageIndex + 1}: frentes`}>
          <span className="ps-page-label">Hoja {pageIndex + 1} · frentes</span>
          {/* Cada tarjeta en el lugar que le da el acomodador; las giradas ocupan alto × ancho y la
              tarjeta adentro rota 90°. Un div (no un botón) porque adentro va el botoncito de estilo. */}
          <div className="ps-pack" style={{ width: `${cardArea.width}mm`, height: `${cardArea.height}mm` }}>
            {page.map((item, slotIndex) => {
              const slot = cardSlots[slotIndex] || { x: 0, y: 0, rotated: false };
              const card = <CardFront design={cardDesignOf(item)} layout={settings.cardLayout} item={item} host={host} style={cardStyle} closed={flapClosed} fresh={settings.flapFresh} />;
              return <div role="button" tabIndex={0} key={item.id} data-card={item.id} className={`ps-cell ps-selectable${settings.cutLines ? " has-cut" : ""}${isPicked(item.id) ? " is-selected" : ""}${slot.rotated ? " is-rotated" : ""}`} style={{ left: `${slot.x}mm`, top: `${slot.y}mm`, width: `${slot.rotated ? height : width}mm`, height: `${slot.rotated ? width : height}mm` }} {...pickProps(item.id)} onKeyDown={(event) => selectItemFromKeyboard(event, item.id)} aria-label={`Seleccionar tarjeta con código ${item.code}`}>
                {styleChip(item)}
                {slot.rotated ? <div className="ps-rot" style={{ width: `${width}mm`, height: `${height}mm`, transform: `translateX(${height}mm) rotate(90deg)` }}>{card}</div> : card}
              </div>;
            })}
          </div>
          <SheetFoot batchName={batchName} page={pageIndex + 1} pages={cardPages.length} detail="Tarjetas · frentes" />
        </section>
        {cardBoth && <section className="ps-page" aria-label={`Hoja ${pageIndex + 1}: dorsos`}>
          <span className="ps-page-label">Hoja {pageIndex + 1} · dorsos (atrás de la anterior)</span>
          <div className="ps-grid" style={gridStyle(cardCols, width, cardGap)}>
            {/* Espejado por fila: el dorso de la columna 1 va en la última, y así. */}
            {Array.from({ length: Math.ceil(page.length / cardCols) * cardCols }, (_, cell) => {
              const row = Math.floor(cell / cardCols);
              const item = page[row * cardCols + (cardCols - 1 - (cell % cardCols))];
              return item
                ? <button type="button" key={cell} className={`ps-cell ps-selectable${settings.cutLines ? " has-cut" : ""}${isPicked(item.id) ? " is-selected" : ""}`} {...pickProps(item.id)} aria-label={`Seleccionar dorso de la tarjeta con código ${item.code}`}><CardBack design={cardDesignOf(item)} layout={settings.cardLayout} host={host} style={cardStyle} /></button>
                : <div key={cell} className="ps-cell"><div style={cardStyle} /></div>;
            })}
          </div>
          <SheetFoot batchName={batchName} page={pageIndex + 1} pages={cardPages.length} detail="Tarjetas · dorsos" />
        </section>}
      </div>) : settings.tagOutput === "pairs" ? pairPages.map((page, pageIndex) => [pageTools(page, pageIndex, pairPages.length, perPairPage), <section key={pageIndex} className="ps-page ps-pair-page" aria-label={`Hoja ${pageIndex + 1}: frentes y dorsos de chapitas`}>
        <span className="ps-page-label">Hoja {pageIndex + 1} · pares para armado</span>
        <div className="ps-grid ps-pair-grid" style={{ gridTemplateColumns: `repeat(${pairCols}, ${pairWidth}mm)`, gap: `${pairGap}mm` }}>
          {page.map((item) => <div role="button" tabIndex={0} key={item.id} data-card={item.id} className={`ps-print-pair ps-selectable${isPicked(item.id) ? " is-selected" : ""}${failedIds.has(item.id) ? " is-failed" : ""}${pendingIds.has(item.id) ? " is-pending" : ""}`} {...pickProps(item.id)} onKeyDown={(event) => selectItemFromKeyboard(event, item.id)} aria-label={`Seleccionar chapita con código ${item.code}${pendingIds.has(item.id) ? ", por imprimir" : ""}`}>
            <span className="ps-tools">{partnerButton(item)}</span>
            <div className="ps-print-pair-faces">
              {tagArtwork(item, "front", `pair-${pageIndex}`)}
              {tagArtwork(item, "back", `pair-${pageIndex}`)}
            </div>
          </div>)}
        </div>
        <SheetFoot batchName={batchName} page={pageIndex + 1} pages={pairPages.length} detail={`Chapitas Ø ${qrSize} mm · ${layoutLabel}`} />
      </section>]) : qrPages.map((page, pageIndex) => <div key={pageIndex} className="ps-pair ps-tag-pages">
        {pageTools(page, pageIndex, qrPages.length, perQrPage)}
        {settings.tagSides !== "back" && <section className="ps-page" aria-label={`Hoja ${pageIndex + 1}: frentes de chapitas`}>
          <span className="ps-page-label">Hoja {pageIndex + 1} · frentes</span>
          <div className="ps-grid" style={gridStyle(qrCols, qrSize, qrGap)}>
            {page.map((item) => <div key={item.id}>{tagCell(item, "front")}</div>)}
          </div>
          <SheetFoot batchName={batchName} page={pageIndex + 1} pages={qrPages.length} detail={`Chapitas Ø ${qrSize} mm · frentes`} />
        </section>}
        {settings.tagSides !== "front" && <section className="ps-page" aria-label={`Hoja ${pageIndex + 1}: dorsos de chapitas`}>
          <span className="ps-page-label">Hoja {pageIndex + 1} · dorsos (atrás de la anterior)</span>
          <div className="ps-grid" style={gridStyle(qrCols, qrSize, qrGap)}>
            {Array.from({ length: Math.ceil(page.length / qrCols) * qrCols }, (_, cell) => {
              const row = Math.floor(cell / qrCols);
              const item = page[row * qrCols + (qrCols - 1 - (cell % qrCols))];
              return <div key={cell}>{item ? tagCell(item, "back") : <div style={{ width: `${qrSize}mm`, height: `${qrCell}mm` }} />}</div>;
            })}
          </div>
          <SheetFoot batchName={batchName} page={pageIndex + 1} pages={qrPages.length} detail={`Chapitas Ø ${qrSize} mm · dorsos`} />
        </section>}
      </div>)}
    </main>
    {editingItem && canEdit(editingItem.id) && <TagDesigner frontStyle={frontStyle} frontVersion={frontVersion} key={editingItem.id} initial={printOf(editingItem.id, {})}
      number={unitNumber(editingItem.number)} diameter={qrSize} hole={settings.tagHole}
      auto={tagCharacterFor(settings.tagCharacter, editingItem.number - 1)}
      autoColor={automaticColor(editingItem)}
      cancel={() => setEditing(null)} save={print => applyDesign(editingItem.id, print)}
      duplicate={locked || filling ? undefined : duplicateDesign} />}
    {ask && <div className="ps-modal" role="presentation" onClick={() => setAsk(null)}>
      <div className="ps-modal-box" role="alertdialog" aria-modal="true" aria-labelledby="ps-modal-title" onClick={(event) => event.stopPropagation()}>
        <h3 id="ps-modal-title">{ask.title}</h3>
        <p>{ask.text}</p>
        <div className={ask.stack ? "is-stack" : undefined}>
          <button type="button" className="ps-modal-cancel" onClick={() => setAsk(null)}>{ask.cancel || "Cancelar"}</button>
          {ask.actions.map((action) => <button key={action.label} type="button" className={action.main ? "ps-modal-ok" : "ps-modal-cancel"} autoFocus={action.main} onClick={() => { action.run(); setAsk(null); }}>{action.label}</button>)}
        </div>
      </div>
    </div>}
    {toast && <div className="ps-toast" role="status">{toast}<button type="button" onClick={() => setToast("")} aria-label="Cerrar">✕</button></div>}
  </div>;
}
