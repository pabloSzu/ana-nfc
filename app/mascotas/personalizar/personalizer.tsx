"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { FiArrowRight, FiCamera, FiCheck, FiCopy, FiEdit2, FiSearch } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa6";
import { CONTACT_WHATSAPP } from "@/lib/terms";
import { petOffers, petUpgrade, pesos, type PetOffer } from "@/lib/pet-offer";
import { isCat, isGeneric, TagBack, TagFront } from "@/app/admin/chapitas/[id]/imprimir/tag-face";
import { vectorQr } from "@/app/admin/chapitas/[id]/imprimir/qr-vector";
import { choiceUrl, colorLabel, publicColors, publicPets, readChoice, type TagChoice } from "@/app/admin/chapitas/[id]/imprimir/tag-choice";

const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const groups = ["Todos", "Perros", "Gatos", "Íconos"];

export default function Personalizer({ demoUrl }: { demoUrl: string }) {
  const demo = useMemo(() => vectorQr(demoUrl), [demoUrl]);
  const [choice, setChoice] = useState<TagChoice>({ name: "", character: "golden", color: "rainbow" });
  const [offer, setOffer] = useState<PetOffer>("catalog");
  const [exampleCat, setExampleCat] = useState(false);
  const [filter, setFilter] = useState("Todos");
  const [search, setSearch] = useState("");
  const [back, setBack] = useState(false);
  const [review, setReview] = useState(false);
  const [notice, setNotice] = useState("");
  const [url, setUrl] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const pet = publicPets.find(p => p.id === choice.character)!;
  const pets = publicPets.filter(p => (filter === "Todos" || filter === (isGeneric(p) ? "Íconos" : isCat(p.id) ? "Gatos" : "Perros")) &&
    normalize(p.label + " " + p.id).includes(normalize(search)));
  const custom = offer === "custom";
  const price = pesos(petOffers[offer].price);
  const name = custom ? choice.name.trim() : "";
  const model = custom ? (exampleCat ? "orange-tabby-cat" : "golden") : choice.character;
  const color = colorLabel(choice.color);
  const animal = exampleCat ? "Gato" : "Perro";

  useEffect(() => {
    const load = () => {
      if (!window.location.hash) {
        setOffer(new URLSearchParams(window.location.search).get("tipo") === "personalizada" ? "custom" : "catalog");
        setReview(false);
        return;
      }
      const saved = readChoice(window.location.href);
      if (!saved) { setNotice("El enlace está incompleto. Podés armar otro diseño."); return; }
      const byPhoto = saved.photo || !!saved.name;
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
  function selectOffer(next: PetOffer) {
    if (next === offer) return;
    if (next === "custom") setExampleCat(isCat(choice.character));
    setOffer(next); setBack(false); setNotice("");
    window.history.replaceState(null, "", window.location.pathname + (next === "custom" ? "?tipo=personalizada" : ""));
  }
  function showReview(next: boolean) {
    setNotice(""); setReview(next); setBack(false);
    if (!next) window.history.replaceState(null, "", window.location.pathname + (custom ? "?tipo=personalizada" : ""));
    if (next) {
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
  return <div className="pm-workspace">
    <section className="pm-stage" aria-label="Vista previa">
      <div className="pm-medal">
        {back ? <TagBack id="public" qr={demo} diameter={30} color={choice.color} design="v3" />
          : <TagFront id="public" diameter={30} color={choice.color} character={model} name={custom ? name || "Luna" : ""} design="brand" />}
      </div>
      <div className="pm-toggle" role="group" aria-label="Vista de la chapita">
        {["Frente","Dorso"].map((side,i) => <button key={side} type="button" aria-pressed={back === !!i} onClick={() => setBack(!!i)}>{side}</button>)}
      </div>
      <small>{back ? "Dorso de ejemplo · El QR final será único" : custom ? (name ? "Ejemplo · La ilustración se hace con tu foto" : "Luna es un ejemplo · Escribí su nombre") : pet.label + " · " + color}</small>
    </section>
    <section className="pm-panel">
      <h1 ref={heading} tabIndex={-1}>{review ? "Revisá tu pedido" : "Diseñá su chapita"}</h1>
      {review ? <div className="pm-review">
        <dl>{[["Chapita",petOffers[offer].title],...(custom ? [["Nombre",name.toLocaleUpperCase("es-AR")],["Ilustración",animal + " · A partir de tu foto"]] : [["Modelo",pet.label],["Nombre","Sin nombre"]]),["Color",color],["Precio",price]].map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <button type="button" onClick={() => showReview(false)}><FiEdit2 /> Editar diseño</button>
        <p>{custom && "Cuando se abra WhatsApp, adjuntá una foto de frente donde se vean las orejas. "}Coordiná el pago y la entrega por chat.</p>
        <a className="pm-primary" href={CONTACT_WHATSAPP + "?text=" + encodeURIComponent(message)} target="_blank" rel="noreferrer"><FaWhatsapp /> Pedir por WhatsApp</a>
        <button type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(url); setNotice("Enlace copiado."); }
          catch { setNotice("Copiá el enlace del diseño desde la barra de direcciones."); }
        }}><FiCopy /> Copiar enlace del diseño</button>
      </div> : <form onSubmit={e => {
        e.preventDefault();
        if (custom && (!name || /[\p{C}\u2028\u2029]/u.test(name))) { setNotice("Escribí un nombre válido."); return; }
        showReview(true);
      }}>
        <div className="pm-offers" role="group" aria-label="Tipo de chapita">
          {(["catalog","custom"] as const).map(key => <button key={key} type="button" aria-pressed={offer === key} onClick={() => selectOffer(key)}>
            <b>{petOffers[key].title}</b><span>{pesos(petOffers[key].price)}</span>
            <small>{key === "catalog" ? "Dibujo sin nombre" : "Su retrato y su nombre"}</small>
          </button>)}
        </div>
        {custom ? <>
          <div className="pm-photo"><FiCamera /><div><strong>De tu foto a su chapita</strong>
            <p>Al hacer el pedido, mandanos por WhatsApp una foto de frente. La usamos para dibujar su carita y sus marcas.</p>
          </div></div>
          <div className="pm-tools"><strong>Tu mascota</strong><div className="pm-toggle" role="group" aria-label="Tu mascota">
            {["Perro","Gato"].map((value,i) => <button key={value} type="button" aria-pressed={exampleCat === !!i} onClick={() => {setExampleCat(!!i); setBack(false);}}>{value}</button>)}
          </div></div>
          <label className="pm-name">Nombre en la chapita
            <input value={choice.name} placeholder="Ej. Luna" required maxLength={14} autoComplete="off" onChange={e => change({ name: e.target.value })} />
          </label>
        </> : <>
          <div className="pm-tools"><strong>Elegí el dibujo</strong>
            <div className="pm-toggle" role="group" aria-label="Mascotas">{groups.map(group =>
              <button key={group} type="button" aria-pressed={filter === group} onClick={() => {setFilter(group); setSearch(""); grid.current?.scrollTo(0,0);}}>{group}</button>)}</div>
          </div>
          <label className="pm-search"><FiSearch /><input type="search" onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); if (pets.length === 1) change({character: pets[0].id}); event.currentTarget.blur(); } }} aria-label="Buscar por raza o color" placeholder="Buscar por raza o color" value={search} onChange={e => {setSearch(e.target.value); grid.current?.scrollTo(0,0);}} /></label>
          <div className="pm-grid" ref={grid} role="group" aria-label="Dibujos">
            {pets.map(p => <button type="button" key={p.id} aria-pressed={choice.character === p.id} onClick={() => change({character:p.id})}>
              <Image src={p.faceSrc} alt="" width={58} height={58} unoptimized />{p.label}{choice.character === p.id && <FiCheck aria-hidden="true" />}
            </button>)}
            {!pets.length && <p>Probá con otra raza o <button type="button" onClick={() => {setSearch(""); setFilter("Todos");}}>ver todos los dibujos</button>.</p>}
          </div>
        </>}
        <div className="pm-tools"><strong>Color de fondo</strong><span>{color}</span></div>
        <div className="pm-colors" role="group" aria-label="Color de fondo">{publicColors.map(c =>
          <button key={c.id} type="button" style={{ background:c.value }} aria-pressed={choice.color === c.id} aria-label={colorLabel(c.id)} title={colorLabel(c.id)} onClick={() => change({ color:c.id })}>{choice.color === c.id && <FiCheck />}</button>)}
        </div>
        <label className="pm-picker"><input type="color" aria-label="Elegir otro color" value={choice.color.startsWith("#") ? choice.color : "#5966dd"} onChange={e => change({color:e.target.value})} /> Elegir otro color</label>
        <button className="pm-primary" type="submit">Revisar pedido · {price} <FiArrowRight /></button>
        {!custom && <button type="button" className="pm-upgrade" onClick={() => selectOffer("custom")}>Sumá su retrato y nombre por {petUpgrade} más</button>}
      </form>}
      {notice && <p role="status">{notice}</p>}
    </section>
  </div>;
}