"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { FiMaximize2, FiMinimize2, FiArrowRight, FiCamera, FiChevronLeft, FiCheck, FiEdit2, FiSearch, FiUpload } from "react-icons/fi";
import { compressImage } from "@/lib/compress-image";
import { FaWhatsapp } from "react-icons/fa6";
import { CONTACT_WHATSAPP } from "@/lib/terms";
// Se abre api.whatsapp.com directo: la redirección de wa.me rompe los emojis (el 🐾 llegaba como «�»).
import { petOffers, petUpgrade, pesos, type PetOffer } from "@/lib/pet-offer";
import { isCat, isGeneric, TagBack, TagFront } from "@/app/admin/chapitas/[id]/imprimir/tag-face";
import type { FrontVersion } from "@/app/admin/chapitas/[id]/imprimir/custom-art";
import { vectorQr } from "@/app/admin/chapitas/[id]/imprimir/qr-vector";
import { choiceUrl, colorLabel, lime, publicColors, publicPets, readChoice, type TagChoice } from "@/app/admin/chapitas/[id]/imprimir/tag-choice";

const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const groups = ["Todos", "Perros", "Gatos", "Íconos"];

const featured = ["black", "#ffffff", "blue", "violet", "pink", "green", "rainbow", "rainbow-v"];
const paletteOrder = [...publicColors].sort((a,b) => {
  const rank = (id:string) => featured.includes(id) ? featured.indexOf(id) : featured.length;
  return rank(a.id) - rank(b.id);
});

const orderColors = ["black", "#ffffff", "blue", "violet", "#ffbace", lime.id, "rainbow", "rainbow-v"]
  .map(id => [...publicColors, lime].find(c => c.id === id)!);

function colorsForModel(keys: string[], model: string) {
  const prefix = model + "/";
  const ids = new Set(keys.filter(key => key.startsWith(prefix)).map(key => key.slice(prefix.length).toLowerCase()));
  const colors = paletteOrder.filter(c => ids.has(c.id));
  for (const id of ids) {
    if (/^#[0-9a-f]{6}$/.test(id) && !colors.some(c => c.id === id)) {
      colors.push({ id, value:id, label:colorLabel(id) });
    }
  }
  return colors;
}

function StockDots({colors}: {colors: typeof publicColors}) {
  return <span className="pm-stock-dots" aria-hidden="true" title={colors.map(c => colorLabel(c.id)).join(", ")}>
    {colors.slice(0,3).map(c => <i key={c.id} style={{background:c.value}} />)}
    {colors.length > 3 && <span>+{colors.length - 3}</span>}
  </span>;
}

// `sample` muestra la versión completa (En stock / A pedido). Con `live` es la tienda real:
// el stock sale de /api/mascotas/stock y el pedido se manda por WhatsApp. Sin `live` es la demo.
export default function Personalizer({ demoUrl, sample, live = false, showStock = true, logo }: { demoUrl: string; sample?: string[]; live?: boolean; showStock?: boolean; logo?: ReactNode }) {
  const trial = !!sample && !live;
  const demo = useMemo(() => vectorQr(demoUrl), [demoUrl]);
  const [choice, setChoice] = useState<TagChoice>(() => {
    if (!sample) return { name:"", character:"golden", color:"rainbow" };
    const character = publicPets.find(p => colorsForModel(sample,p.id).length)?.id ?? "golden";
    const color = colorsForModel(sample,character)[0]?.id ?? (live ? "rainbow" : "blue");
    return {name:"", character, color};
  });
  const [stock, setStock] = useState<string[] | null>(sample ?? null);
  // Cómo es el frente de cada chapita en stock (versión y si lleva título), para mostrarla tal cual.
  const [looks, setLooks] = useState<Record<string, { v: number; t: boolean }>>({});
  const [palette, setPalette] = useState(false);
  const [ready, setReady] = useState(!!sample?.length);
  useEffect(() => {
    if (trial || !showStock) return;
    const controller = new AbortController();
    fetch("/api/mascotas/stock", { signal: controller.signal, cache:"no-store" })
      .then(r => r.ok ? r.json() : null)
      .then((data: unknown) => {
        const body = data as { keys?: unknown; looks?: Record<string, { v: number; t: boolean }> } | null;
        const keys = Array.isArray(data) ? data as string[] : Array.isArray(body?.keys) ? body.keys as string[] : null;
        if (!keys) return;
        setStock(keys);
        if (body?.looks && typeof body.looks === "object") setLooks(body.looks);
        // En la tienda real arranca en "En stock" si hay alguna ya hecha y no viene de un link guardado.
        const personal = new URLSearchParams(window.location.search).get("tipo") === "personalizada";
        if (!live || !keys.length || window.location.hash || personal) return;
        const character = publicPets.find(p => colorsForModel(keys, p.id).length)?.id;
        if (!character) return;
        setChoice(prev => ({ ...prev, character, color: colorsForModel(keys, character)[0].id }));
        setReady(true);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [trial, live, showStock]);
  const [offer, setOffer] = useState<PetOffer>("catalog");
  const [exampleCat, setExampleCat] = useState(false);
  const [filter, setFilter] = useState("Todos");
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [zoomed, setZoomed] = useState(false);
  const [back, setBack] = useState(false);
  const [review, setReview] = useState(false);
  const [notice, setNotice] = useState("");
  const [url, setUrl] = useState("");
  const [receive, setReceive] = useState<"envio" | "retiro">("envio");
  const [place, setPlace] = useState("");
  const [placeError, setPlaceError] = useState(false);
  const placeInput = useRef<HTMLInputElement>(null);
  const [quote, setQuote] = useState<{ cp: string; loading: boolean; rates: { code: string; label: string; total: number }[] } | null>(null);
  const [rateCode, setRateCode] = useState("");
  const [photo, setPhoto] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const [uploading, setUploading] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  // true cuando "Revisá tu pedido" se abrió desde el diseño: así el Atrás (el de la página o el del
  // celular) vuelve al diseño en vez de salir de la página.
  const pushed = useRef(false);
  const grid = useRef<HTMLDivElement>(null);
  const pet = publicPets.find(p => p.id === choice.character)!;
  const stocked = (id:string, shade:string) => !!stock?.includes(id + "/" + shade.toLowerCase());
  const inventory = useMemo(() => new Map<string, typeof publicColors>(
    publicPets.map(p => [p.id, colorsForModel(stock ?? [], p.id)])
  ), [stock]);
  const hasStock = (id:string) => !!inventory.get(id)?.length;
  const pets = publicPets.filter(p => (!ready || hasStock(p.id)) && (filter === "Todos" || filter === (isGeneric(p) ? "Íconos" : isCat(p.id) ? "Gatos" : "Perros")) &&
    normalize(p.label + " " + p.id).includes(normalize(search)));

  const custom = offer === "custom";
  const price = pesos(petOffers[offer].price);
  const name = custom ? choice.name.trim() : "";
  const model = custom ? (exampleCat ? "orange-tabby-cat" : "golden") : choice.character;
  const color = colorLabel(choice.color);

  const inStock = (id:string) => !custom && stocked(model,id);
  const availableColors = custom ? [] : inventory.get(model) ?? [];
  const singleColor = ready && availableColors.length === 1;
  const quickColors = orderColors;
  const moreColors = [...publicColors, ...availableColors.filter(c => !publicColors.some(p => p.id === c.id))]
    .filter(c => !quickColors.some(quick => quick.id === c.id));
  const extraSelected = sample && !ready && !quickColors.some(c => c.id === choice.color);
  const extraShade = moreColors.find(c => c.id === choice.color)?.value ?? choice.color;
  const swatch = (c:typeof publicColors[number]) => (
    <button key={c.id} type="button"
      style={{ background:c.value }} aria-pressed={choice.color === c.id}
      aria-label={colorLabel(c.id) + (sample && inStock(c.id) ? " · En stock" : "")}
      title={colorLabel(c.id)} onClick={() => {change({ color:c.id }); setPalette(false);}}>
      {choice.color === c.id && <FiCheck />}
    </button>
  );
  const exampleName = sample ? (exampleCat ? "Jazmín" : "Rocco") : "Luna";
  const animal = exampleCat ? "Gato" : "Perro";

  useEffect(() => {
    const load = () => {
      if (!window.location.hash) {
        pushed.current = false;
        const personal = new URLSearchParams(window.location.search).get("tipo") === "personalizada";
        if (personal) setReady(false);
        setOffer(personal ? "custom" : "catalog");
        setReview(false);
        return;
      }
      const saved = readChoice(window.location.href);
      if (!saved) { setNotice("El enlace está incompleto. Podés armar otro diseño."); return; }
      const byPhoto = saved.photo || !!saved.name;
      setReady(false);
      setOffer(byPhoto ? "custom" : "catalog");
      setExampleCat(isCat(saved.character));
      setBack(false);
      setChoice({ name:saved.name, color:saved.color, character:saved.character });
      setUrl(choiceUrl(window.location.origin, saved, byPhoto));
      setReview(true);
      setNotice("");
    };
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);

  function change(patch: Partial<TagChoice>) {
    setChoice(prev => ({ ...prev, ...patch }));
    setBack(false); setNotice("");
  }
  function chooseDrawing(character:TagChoice["character"], immediate = ready) {
    let color = choice.color;
    if (immediate && !stocked(character,color)) color = inventory.get(character)?.[0]?.id ?? color;
    change({character, color});
  }
  function delivery(immediate:boolean) {
    if (immediate === ready) return;
    if (immediate && custom) selectOffer("catalog");
    setZoomed(false); setPalette(false); setSearchOpen(false); setReady(immediate);
    if (!immediate) chooseDrawing(choice.character, false);
    setSearch(""); setFilter("Todos"); grid.current?.scrollTo(0,0);
    if (immediate) {
      const first = hasStock(choice.character) ? choice.character : publicPets.find(p => hasStock(p.id))?.id;
      if (first) chooseDrawing(first, true);
    }
  }
  function selectExample(cat: boolean) {
    setExampleCat(cat);
    setPalette(false);
    change(sample ? {color:cat ? "#ffffff" : "black"} : {});
  }
  function selectOffer(next: PetOffer) {
    if (next === offer) return;
    if (next === "custom") selectExample(isCat(choice.character));
    if (sample && next === "catalog") chooseDrawing(choice.character, false);
    setPalette(false); setReady(false); setSearchOpen(false); setSearch(""); setFilter("Todos");
    setOffer(next); setBack(false); setNotice("");
    window.history.replaceState(null, "", window.location.pathname + (next === "custom" ? "?tipo=personalizada" : ""));
  }
  function showReview(next: boolean) {
    setNotice(""); setReview(next); setBack(false);
    if (!next) {
      if (pushed.current) { pushed.current = false; window.history.back(); }
      else window.history.replaceState(null, "", window.location.pathname + (custom ? "?tipo=personalizada" : ""));
    }
    if (next) {
      if (trial) { setZoomed(false); window.scrollTo({ top:0 }); return; }
      setZoomed(false);
      const link = choiceUrl(window.location.origin, { name, character:model, color:choice.color }, custom);
      setUrl(link);
      if (live && !pushed.current) { pushed.current = true; window.history.pushState(null, "", link); }
      else window.history.replaceState(null, "", link);
    }
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }
  const postcode = place.toUpperCase().replace(/^[A-Z]/, "").match(/\d{4}/)?.[0] ?? "";
  useEffect(() => {
    if (!review || receive !== "envio" || !postcode) { setQuote(null); return; }
    const controller = new AbortController();
    setQuote({ cp: postcode, loading: true, rates: [] });
    const timer = setTimeout(() => {
      fetch(`/api/mascotas/envio?cp=${postcode}&tipo=${offer}`, { signal: controller.signal, cache: "no-store" })
        .then(r => r.json()).then(data => {
          const rates = Array.isArray(data?.rates) ? data.rates : [];
          setQuote({ cp: postcode, loading: false, rates });
          setRateCode(code => rates.some((r: { code: string }) => r.code === code) ? code : rates[0]?.code ?? "");
        })
        .catch(() => { if (!controller.signal.aborted) setQuote({ cp: postcode, loading: false, rates: [] }); });
    }, 450);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [review, receive, postcode, offer]);
  const rate = receive === "envio" && quote && !quote.loading ? quote.rates.find(r => r.code === rateCode) : undefined;
  const message = [
    "¡Hola BIONFC! Quiero pedir esta chapita 🐾",
    "• " + (custom ? "Personalizada con su carita · " + animal + " · Nombre: " + name : "Diseño listo · " + pet.label),
    "• Color: " + color,
    "• Precio: " + price + (!custom && showStock && stock ? (inStock(choice.color) ? " (en stock)" : " (a pedido)") : ""),
    "• Entrega: " + (receive === "retiro" ? "Retiro en Córdoba" : rate ? rate.label + " · Andreani · CP " + postcode + " · " + pesos(rate.total) : "Envío por Andreani a " + place.trim()),
    rate ? "• Total: " + pesos(petOffers[offer].price + rate.total) : "",
    custom ? (photo ? "• Foto: " + photo : "• Te mando una foto de su carita por acá.") : "",
    "Diseño: " + url,
  ].filter(Boolean).join("\n");
  async function uploadPhoto(file: File) {
    setNotice(""); setUploading(true);
    try {
      const small = await compressImage(file, 1600, .85);
      const body = new FormData();
      body.append("foto", small);
      const response = await fetch("/api/mascotas/foto", { method:"POST", body });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.url) throw new Error(data?.error ?? "");
      setPhoto(data.url);
      setPhotoPreview(URL.createObjectURL(small));
    } catch (error) {
      setNotice(error instanceof Error && error.message ? error.message : "No se pudo subir la foto. Probá de nuevo o mandala por WhatsApp.");
    } finally { setUploading(false); }
  }
  const missingPlace = receive === "envio" && !place.trim();
  // En stock se ve la chapita real (su versión del frente, con o sin título); a pedido, el modelo actual.
  const look = !custom && !back ? looks[model + "/" + choice.color.toLowerCase()] : undefined;
  const medal = <div className="pm-medal">
    {back ? <TagBack id="public" qr={demo} diameter={30} color={choice.color} design="v3" />
      : <TagFront examplePortrait={sample && custom ? (exampleCat ? "jazmin" : "rocco") : undefined} id="public" diameter={30} color={choice.color} character={model} name={custom ? name || exampleName : ""} design={look ? (look.t ? "titled" : "brand") : sample ? "titled" : "brand"} frontVersion={look?.v as FrontVersion | undefined} />}
    {sample && <span className="pm-resin" aria-hidden="true" />}
  </div>;
  const title = <h1 ref={heading} tabIndex={-1}>{review ? "Revisá tu pedido" : "Diseñá su chapita"}</h1>;
  const availability = inStock(choice.color) ? (ready ? "En stock" : "También en stock") : "A pedido";
  const compactList = ready && publicPets.filter(p => hasStock(p.id)).length <= 8;
  return <>{logo && <header>
    <Link href="/mascotas" aria-label="Inicio de BioNFC Mascotas">{logo}</Link>
    {review
      ? <button type="button" className="pm-back" onClick={() => showReview(false)}><FiChevronLeft /> Atrás</button>
      : <Link href="/mascotas"><FiChevronLeft /> Volver a Mascotas</Link>}
  </header>}
  <div className="pm-workspace">
    {sample && <div className="pm-intro">
      {title}
      {!review && <p className="pm-perks">NFC + QR · Sin app ni abono · Hecha a mano</p>}
      {!review && (trial || !!stock?.length) && <div className="pm-delivery" role="group" aria-label="Disponibilidad">
        <button type="button" aria-pressed={ready} disabled={!stock?.length} onClick={()=>delivery(true)}>En stock<small>Ya fabricadas</small></button>
        <button type="button" aria-pressed={!ready} onClick={()=>delivery(false)}>A pedido<small>Lista en 2 días hábiles</small></button>
      </div>}
    </div>}
    <section className="pm-stage" aria-label="Vista previa">
      {sample && showStock && <span role="status" className={"pm-availability " + (!custom && stocked(model,choice.color) ? "is-ready" : "")}>
        {availability}
      </span>}
      {sample ? <div className="pm-photo-stage" data-zoom={zoomed}>
        {medal}
        <button type="button" className="pm-zoom" aria-label={zoomed ? "Alejar chapita" : "Ampliar chapita"} onClick={()=>setZoomed(!zoomed)}>
          {zoomed ? <FiMinimize2/> : <FiMaximize2/>}
        </button>
      </div> : medal}
      {sample && <b className="pm-caption">{custom ? name || exampleName : pet.label}</b>}
      <div className="pm-toggle" role="group" aria-label="Vista de la chapita">
        {["Frente","Dorso"].map((side,i) => <button key={side} type="button" aria-pressed={back === !!i} onClick={() => setBack(!!i)}>{side}</button>)}
      </div>
      <small>{back ? "Dorso de ejemplo · El QR final será único" : custom ? (name ? "Ejemplo · La ilustración se hace con tu foto" : exampleName + " es un ejemplo · Escribí su nombre") : sample ? color : pet.label + " · " + color}</small>
      <small className="pm-size">Imagen ilustrativa · Mide 3 cm de diámetro</small>
    </section>
    <section className="pm-panel">
      {!sample && title}
      {review ? <div className="pm-review">
        <dl>{[["Chapita",petOffers[offer].title],...(custom ? [["Nombre",name.toLocaleUpperCase("es-AR")],["Ilustración",animal + " · A partir de tu foto"]] : [["Modelo",pet.label],["Nombre","Sin nombre"]]),["Color",color],...(sample ? [["Preparación",inStock(choice.color) ? "En stock" : "Lista en 2 días hábiles"]] : []),...(rate ? [["Envío",pesos(rate.total)],["Total",pesos(petOffers[offer].price + rate.total)]] : [["Precio",price + (review && receive === "envio" ? " + envío" : "")]])].map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <button type="button" onClick={() => showReview(false)}><FiEdit2 /> Editar diseño</button>
        {custom && <div className="pm-order-photo">
          <strong>Foto de {name || "tu mascota"}</strong>
          <p>De frente, con buena luz y que se vean las orejas. Te mostramos gratis por WhatsApp cómo queda antes de hacerla.</p>
          <label className="pm-upload" aria-busy={uploading}>
            {photoPreview ? <img src={photoPreview} alt="" /> : <FiUpload aria-hidden="true" />}
            <span>{uploading ? "Subiendo…" : photo ? "Cambiar foto" : "Subir foto"}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" hidden disabled={uploading}
              onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) uploadPhoto(file); }} />
          </label>
        </div>}
        <fieldset className="pm-receive">
          <legend>¿Cómo la recibís?</legend>
          {([["envio","Envío a todo el país","Por Andreani, a domicilio o sucursal"],["retiro","Retiro en Córdoba","Coordinamos día y lugar"]] as const).map(([key,label,hint]) =>
            <label key={key} className="pm-option"><input type="radio" name="receive" checked={receive === key} onChange={() => { setReceive(key); setNotice(""); }} /><span><b>{label}</b><small>{hint}</small></span></label>)}
          {receive === "envio" && <label className="pm-name">Código postal
            <input ref={placeInput} aria-invalid={placeError} value={place} onChange={e => { setPlace(e.target.value); setPlaceError(false); }} maxLength={60} placeholder="Ej. 5900" inputMode="numeric" autoComplete="postal-code" />
          </label>}
          {receive === "envio" && placeError && <small className="pm-error" role="alert">Escribí tu código postal para cotizar el envío.</small>}
          {receive === "envio" && quote?.loading && <small>Cotizando con Andreani…</small>}
          {receive === "envio" && quote && !quote.loading && quote.rates.length > 0 && <div className="pm-rates" role="radiogroup" aria-label="Tipo de envío">
            {quote.rates.map(r => <label key={r.code} className="pm-option"><input type="radio" name="rate" checked={rateCode === r.code} onChange={() => setRateCode(r.code)} /><span><b>{r.label}</b><small>Andreani · CP {quote.cp}</small></span><strong>{pesos(r.total)}</strong></label>)}
          </div>}
          <small>{receive === "retiro" ? "Sin costo de envío. Lo coordinamos por WhatsApp." : quote && !quote.loading && quote.rates.length ? "El envío lo paga quien compra." : quote && !quote.loading ? "No pudimos cotizar ese código postal. Te lo cotizamos por WhatsApp." : "El envío lo paga quien compra. Escribí tu código postal para ver el costo."}</small>
        </fieldset>
        <p className="pm-pay">Pago por transferencia · Te pasamos los datos por WhatsApp.</p>
        {trial ? <p>Estás en una prueba. No se envía ningún pedido.</p> : <>
        <a className="pm-primary" href={"https://api.whatsapp.com/send?phone=" + CONTACT_WHATSAPP.replace(/\D/g, "") + "&text=" + encodeURIComponent(message)} target="_blank" rel="noreferrer"
          aria-busy={uploading}
          onClick={e => {
            if (uploading) { e.preventDefault(); return; }
            if (missingPlace) { e.preventDefault(); setPlaceError(true); placeInput.current?.focus(); }
          }}><FaWhatsapp /> Pedir por WhatsApp</a></>}
      </div> : <form onSubmit={e => {
        e.preventDefault();
        if (custom && (!name || /[\p{C}\u2028\u2029]/u.test(name))) { setNotice("Escribí un nombre válido."); return; }
        showReview(true);
      }}>
        {!ready && <div className="pm-offers" role="group" aria-label="Tipo de chapita">
          {(["catalog","custom"] as const).map(key => <button key={key} type="button" aria-pressed={offer === key} onClick={() => selectOffer(key)}>
            <b>{petOffers[key].title}</b><span>{pesos(petOffers[key].price)}</span>
            <small>{key === "catalog" ? "Dibujo sin nombre" : "Su retrato y su nombre"}</small>
          </button>)}
        </div>}
        {custom ? <>
          <div className="pm-photo"><FiCamera /><div><strong>De tu foto a su chapita</strong>
            <p>{trial ? "Al hacer el pedido, mandanos por WhatsApp una foto de frente." : "En el paso siguiente subís una foto de frente."} La usamos para dibujar su carita y sus marcas.</p>
          </div></div>
          {sample ? <div className="pm-examples" role="group" aria-label="Ejemplos de retratos">
            {(["rocco","jazmin"] as const).map((id,i) => <button key={id} type="button" aria-pressed={exampleCat === !!i} onClick={()=>selectExample(!!i)}>
              <Image unoptimized src={`/marketing/pets/ejemplo-${id}.webp`} width={48} height={44} alt="" />
              <span>{i ? "Gato" : "Perro"}<small>{i ? "Jazmín" : "Rocco"}</small></span>
              {exampleCat === !!i && <FiCheck/>}
            </button>)}
          </div> : <div className="pm-tools"><strong>Tu mascota</strong><div className="pm-toggle" role="group" aria-label="Tu mascota">
            {["Perro","Gato"].map((value,i) => <button key={value} type="button" aria-pressed={exampleCat === !!i} onClick={() => {setExampleCat(!!i); setBack(false);}}>{value}</button>)}
          </div></div>}
          <label className="pm-name">Nombre en la chapita
            <input value={choice.name} placeholder="Ej. Luna" required maxLength={14} autoComplete="off" onChange={e => change({ name: e.target.value })} />
          </label>
        </> : <>
          {ready && <div className="pm-stock-palette">
            <div className="pm-tools">
              <strong>{singleColor ? "Color de " : "Colores de "}{pet.label}</strong>
              <span>{color}</span>
            </div>
            <div className="pm-shades">
              <div className="pm-colors" role="group" aria-label={"Colores de " + pet.label}>
                {availableColors.map(swatch)}
                {singleColor && <span className="pm-only">Único color en stock</span>}
              </div>
              {singleColor && <button type="button" className="pm-other" onClick={()=>delivery(false)}>Ver otros colores</button>}
            </div>
          </div>}
          {compactList ? <div className="pm-tools"><strong>Elegí el dibujo</strong><span>Sin nombre</span></div> : <>
          <div className="pm-tools"><strong>Elegí el dibujo</strong>
            {sample && <button type="button" className="pm-find" aria-expanded={searchOpen} onClick={()=>{setSearchOpen(!searchOpen); setSearch("");}}><FiSearch/>{searchOpen ? "Cerrar" : "Buscar"}</button>}
            <div className="pm-toggle" role="group" aria-label="Mascotas">{groups.map(group =>
              <button key={group} type="button" aria-pressed={filter === group} onClick={() => {setFilter(group); setSearch(""); setSearchOpen(false); grid.current?.scrollTo(0,0);}}>{group}</button>)}</div>
          </div>
          {(!sample || searchOpen) && <label className="pm-search"><FiSearch /><input autoFocus={!!sample} type="search" onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); if (pets.length === 1) chooseDrawing(pets[0].id); event.currentTarget.blur(); } }} aria-label="Buscar por raza o color" placeholder="Buscar por raza o color" value={search} onChange={e => {setSearch(e.target.value); grid.current?.scrollTo(0,0);}} /></label>}
          </>}
          <div className="pm-grid" data-stock={ready || undefined} ref={grid} role="group" aria-label="Dibujos">
            {pets.map(p => <button type="button" key={p.id} aria-description={ready ? inventory.get(p.id)?.map(c => colorLabel(c.id)).join(", ") : undefined} aria-pressed={choice.character === p.id} onClick={() => chooseDrawing(p.id)}>
              {ready && <StockDots colors={inventory.get(p.id) ?? []} />}
              <Image src={p.faceSrc} alt="" width={58} height={58} unoptimized />{p.label}{choice.character === p.id && <FiCheck aria-hidden="true" />}
            </button>)}
            {!pets.length && <p>Probá con otra raza o <button type="button" onClick={() => {setSearch(""); setFilter("Todos"); setSearchOpen(false); if (ready) delivery(false);}}>ver todos los dibujos</button>.</p>}
          </div>
        </>}
        {!ready && <>
        <div className="pm-tools"><strong>Color de fondo</strong><span>{extraSelected && <i className="pm-extra-shade" aria-hidden="true" style={{background:extraShade}} />}{color}</span></div>
        {sample ? <>
          <div className="pm-shades" data-order>
            <div className="pm-colors" role="group" aria-label="Color de fondo">{quickColors.map(swatch)}</div>
            <button type="button" className="pm-custom-color" aria-expanded={palette} aria-controls="pm-palette" onClick={()=>setPalette(!palette)}>
              <span aria-hidden="true"/>Color personalizado{extraSelected && <FiCheck aria-hidden="true" />}
            </button>
          </div>
          <div id="pm-palette" hidden={!palette}>
            <div className="pm-colors" role="group" aria-label="Más colores">
              {moreColors.map(swatch)}
            </div>
            <label className="pm-picker"><input type="color" aria-label="Elegir tono exacto" value={choice.color.startsWith("#") ? choice.color : "#5966dd"} onChange={e=>change({color:e.target.value})}/> Elegí tu propio tono</label>
          </div>
        </> : <>
          <div className="pm-colors" role="group" aria-label="Color de fondo">{publicColors.map(swatch)}</div>
          <label className="pm-picker"><input type="color" aria-label="Elegir otro color" value={choice.color.startsWith("#") ? choice.color : "#5966dd"} onChange={e => change({color:e.target.value})} /> Elegir otro color</label>
        </>}
        </>}
        {!sample && <p role="status">{custom ? "La hacemos a pedido con su foto y nombre." : stock === null ? "Consultá disponibilidad al pedirla." : stock.includes(model + "/" + choice.color.toLowerCase()) ? "En stock para este dibujo y color." : "La hacemos a pedido en este color."}</p>}
        <button className="pm-primary" type="submit">Revisar pedido · {price} <FiArrowRight /></button>
        {sample && ready ? <button type="button" className="pm-upgrade" onClick={()=>{delivery(false); window.scrollTo({top:0});}}>Ver más dibujos, colores y opciones con nombre →</button> : !sample && !custom && <button type="button" className="pm-upgrade" onClick={() => selectOffer("custom")}>Sumá su retrato y nombre por {petUpgrade} más</button>}
      </form>}
      {!review && <div className="pm-real">
        <strong>Así quedan de verdad</strong>
        <div>{(["rocco","nala","jazmin","arcoiris"] as const).map(id => <Image key={id} unoptimized src={`/marketing/pets/reales/${id}.webp`} width={64} height={80} alt={`Chapita real ${id === "arcoiris" ? "arcoíris" : id}`} />)}</div>
      </div>}
      {notice && <p role="status">{notice}</p>}
    </section>
  </div></>;
}