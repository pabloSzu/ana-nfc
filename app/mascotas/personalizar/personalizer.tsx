"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { FiMaximize2, FiMinimize2, FiArrowRight, FiCamera, FiCheck, FiCopy, FiEdit2, FiSearch } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa6";
import { CONTACT_WHATSAPP } from "@/lib/terms";
import { petOffers, petUpgrade, pesos, type PetOffer } from "@/lib/pet-offer";
import { isCat, isGeneric, TagBack, TagFront } from "@/app/admin/chapitas/[id]/imprimir/tag-face";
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

export default function Personalizer({ demoUrl, sample }: { demoUrl: string; sample?: string[] }) {
  const demo = useMemo(() => vectorQr(demoUrl), [demoUrl]);
  const [choice, setChoice] = useState<TagChoice>(() => {
    if (!sample) return { name:"", character:"golden", color:"rainbow" };
    const character = publicPets.find(p => colorsForModel(sample,p.id).length)?.id ?? "golden";
    const color = colorsForModel(sample,character)[0]?.id ?? "blue";
    return {name:"", character, color};
  });
  const [stock, setStock] = useState<string[] | null>(sample ?? null);
  const [palette, setPalette] = useState(false);
  const [ready, setReady] = useState(!!sample?.length);
  useEffect(() => {
    if (sample) return;
    const controller = new AbortController();
    fetch("/api/mascotas/stock", { signal: controller.signal, cache:"no-store" })
      .then(r => r.ok ? r.json() : null)
      .then(keys => { if (Array.isArray(keys)) setStock(keys); })
      .catch(() => {});
    return () => controller.abort();
  }, [sample]);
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
  const heading = useRef<HTMLHeadingElement>(null);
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
  const quickColors = ready ? availableColors : orderColors;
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
    if (!next) window.history.replaceState(null, "", window.location.pathname + (custom ? "?tipo=personalizada" : ""));
    if (next) {
      if (sample) { setZoomed(false); window.scrollTo({ top:0 }); return; }
      const link = choiceUrl(window.location.origin, { name, character:model, color:choice.color }, custom);
      setUrl(link);
      window.history.replaceState(null, "", link);
    }
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }
  const message = [
    "¡Hola BioNFC! Quiero pedir la chapita " + petOffers[offer].title.toLowerCase() + " de " + price + ".",
    custom ? animal + " · Nombre: " + name + " · Te paso una foto para la ilustración." : pet.label + " · Sin nombre",
    "Fondo: " + color, url,
  ].join("\n");
  const medal = <div className="pm-medal">
    {back ? <TagBack id="public" qr={demo} diameter={30} color={choice.color} design="v3" />
      : <TagFront examplePortrait={sample && custom ? (exampleCat ? "jazmin" : "rocco") : undefined} id="public" diameter={30} color={choice.color} character={model} name={custom ? name || exampleName : ""} design={sample ? "titled" : "brand"} />}
    {sample && <span className="pm-resin" aria-hidden="true" />}
  </div>;
  const title = <h1 ref={heading} tabIndex={-1}>{review ? "Revisá tu pedido" : "Diseñá su chapita"}</h1>;
  const availability = inStock(choice.color) ? (ready ? "En stock" : "También en stock") : "A pedido";
  const compactList = ready && publicPets.filter(p => hasStock(p.id)).length <= 8;
  return <div className="pm-workspace">
    {sample && <div className="pm-intro">
      {title}
      {!review && <div className="pm-delivery" role="group" aria-label="Disponibilidad">
        <button type="button" aria-pressed={ready} disabled={!sample.length} onClick={()=>delivery(true)}>En stock<small>Ya fabricadas</small></button>
        <button type="button" aria-pressed={!ready} onClick={()=>delivery(false)}>A pedido<small>24 a 48 h hábiles</small></button>
      </div>}
    </div>}
    <section className="pm-stage" aria-label="Vista previa">
      {sample && <span role="status" className={"pm-availability " + (!custom && stocked(model,choice.color) ? "is-ready" : "")}>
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
    </section>
    <section className="pm-panel">
      {!sample && title}
      {review ? <div className="pm-review">
        <dl>{[["Chapita",petOffers[offer].title],...(custom ? [["Nombre",name.toLocaleUpperCase("es-AR")],["Ilustración",animal + " · A partir de tu foto"]] : [["Modelo",pet.label],["Nombre","Sin nombre"]]),["Color",color],...(sample ? [["Preparación",inStock(choice.color) ? "En stock" : "24 a 48 h hábiles"]] : []),["Precio",price]].map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <button type="button" onClick={() => showReview(false)}><FiEdit2 /> Editar diseño</button>
        {sample ? <p>Estás en una prueba. No se envía ningún pedido.</p> : <>
        <p>{custom && "Cuando se abra WhatsApp, adjuntá una foto de frente donde se vean las orejas. "}Coordiná el pago y la entrega por chat.</p>
        <a className="pm-primary" href={CONTACT_WHATSAPP + "?text=" + encodeURIComponent(message)} target="_blank" rel="noreferrer"><FaWhatsapp /> Pedir por WhatsApp</a>
        <button type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(url); setNotice("Enlace copiado."); }
          catch { setNotice("Copiá el enlace del diseño desde la barra de direcciones."); }
        }}><FiCopy /> Copiar enlace del diseño</button></>}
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
            <p>Al hacer el pedido, mandanos por WhatsApp una foto de frente. La usamos para dibujar su carita y sus marcas.</p>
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
          {compactList ? <div className="pm-tools"><strong>Elegí el dibujo</strong><span>Sin nombre</span></div> : <>
          <div className="pm-tools"><strong>Elegí el dibujo</strong>
            {sample && <button type="button" className="pm-find" aria-expanded={searchOpen} onClick={()=>{setSearchOpen(!searchOpen); setSearch("");}}><FiSearch/>{searchOpen ? "Cerrar" : "Buscar"}</button>}
            <div className="pm-toggle" role="group" aria-label="Mascotas">{groups.map(group =>
              <button key={group} type="button" aria-pressed={filter === group} onClick={() => {setFilter(group); setSearch(""); setSearchOpen(false); grid.current?.scrollTo(0,0);}}>{group}</button>)}</div>
          </div>
          {(!sample || searchOpen) && <label className="pm-search"><FiSearch /><input autoFocus={!!sample} type="search" onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); if (pets.length === 1) chooseDrawing(pets[0].id); event.currentTarget.blur(); } }} aria-label="Buscar por raza o color" placeholder="Buscar por raza o color" value={search} onChange={e => {setSearch(e.target.value); grid.current?.scrollTo(0,0);}} /></label>}
          </>}
          <div className="pm-grid" ref={grid} role="group" aria-label="Dibujos">
            {pets.map(p => <button type="button" key={p.id} aria-pressed={choice.character === p.id} onClick={() => chooseDrawing(p.id)}>
              <Image src={p.faceSrc} alt="" width={58} height={58} unoptimized />{p.label}{choice.character === p.id && <FiCheck aria-hidden="true" />}
            </button>)}
            {!pets.length && <p>Probá con otra raza o <button type="button" onClick={() => {setSearch(""); setFilter("Todos"); setSearchOpen(false); if (ready) delivery(false);}}>ver todos los dibujos</button>.</p>}
          </div>
        </>}
        <div className="pm-tools"><strong>Color de fondo</strong><span>{extraSelected && <i className="pm-extra-shade" aria-hidden="true" style={{background:extraShade}} />}{color}</span></div>
        {sample ? <>
          <div className="pm-shades" data-order={!ready || undefined} data-many={quickColors.length >= 6 || undefined}>
            <div className="pm-colors" role="group" aria-label="Color de fondo">{quickColors.map(swatch)}</div>
            {!ready && <button type="button" className="pm-custom-color" aria-expanded={palette} aria-controls="pm-palette" onClick={()=>setPalette(!palette)}>
              <span aria-hidden="true"/>Color personalizado{extraSelected && <FiCheck aria-hidden="true" />}
            </button>}
          </div>
          {!ready && <div id="pm-palette" hidden={!palette}>
            <div className="pm-colors" role="group" aria-label="Más colores">
              {moreColors.map(swatch)}
            </div>
            <label className="pm-picker"><input type="color" aria-label="Elegir tono exacto" value={choice.color.startsWith("#") ? choice.color : "#5966dd"} onChange={e=>change({color:e.target.value})}/> Elegí tu propio tono</label>
          </div>}

        </> : <>
          <div className="pm-colors" role="group" aria-label="Color de fondo">{publicColors.map(swatch)}</div>
          <label className="pm-picker"><input type="color" aria-label="Elegir otro color" value={choice.color.startsWith("#") ? choice.color : "#5966dd"} onChange={e => change({color:e.target.value})} /> Elegir otro color</label>
        </>}
        {!sample && <p role="status">{custom ? "La hacemos a pedido con su foto y nombre." : stock === null ? "Consultá disponibilidad al pedirla." : stock.includes(model + "/" + choice.color.toLowerCase()) ? "En stock para este dibujo y color." : "La hacemos a pedido en este color."}</p>}
        <button className="pm-primary" type="submit">Revisar pedido · {price} <FiArrowRight /></button>
        {sample && ready ? <button type="button" className="pm-upgrade" onClick={()=>{delivery(false); window.scrollTo({top:0});}}>Ver más dibujos, colores y opciones con nombre →</button> : !sample && !custom && <button type="button" className="pm-upgrade" onClick={() => selectOffer("custom")}>Sumá su retrato y nombre por {petUpgrade} más</button>}
      </form>}
      {notice && <p role="status">{notice}</p>}
    </section>
  </div>;
}