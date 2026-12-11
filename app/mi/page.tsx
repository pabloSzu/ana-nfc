import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { landingImageUrl } from "@/lib/landing-image";
import { PET_ABOUT_FIELDS, PET_HEALTH_FIELDS, parsePet, petGendered, petImageVersion, petIsFemale, petPhotoStyle, petRows } from "@/lib/pet";
import { FiCreditCard, FiEdit2, FiEye, FiPrinter } from "react-icons/fi";
import { LuPawPrint } from "react-icons/lu";
import PetShareButton from "@/components/pet-share-button";
import MiWelcome, { MiDone } from "./mi-welcome";
// Productos del cliente: chapitas y tarjetas personales vinculadas a su email.
export default async function OwnerHome({ searchParams }: { searchParams: Promise<{ nueva?: string; completa?: string }> }) {
  // Recién terminada (?nueva=id, desde el final del recorrido): se le muestra qué hay acá.
  // Recién completada la ficha (?completa=id, desde los pasos de "Completar"): un aviso.
  const { nueva, completa } = await searchParams;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = String(claims?.claims?.sub || "");
  if (!userId) redirect("/mi/entrar");
  const { data: memberships } = await supabase.from("client_members").select("client_id").eq("user_id", userId);
  const clientIds = (memberships || []).map((row) => row.client_id);
  const { data: pages } = clientIds.length
    ? await supabase.from("landings").select("id,slug,pet_slug,business_name,business_type,logo_url,published,button_style,blocked_at").in("client_id", clientIds).or("business_type.eq.contact,and(business_type.eq.pet,pet_archived_at.is.null)").order("activated_at")
    : { data: [] };
  const pets = (pages || []).filter((page) => page.business_type === "pet");
  const cards = (pages || []).filter((page) => page.business_type === "contact");

  return <main className="mi-main mi-home">
    {/* En la compu, el saludo y "Activar otra" arriba; en el celular, solo el título. */}
    <div className="mi-home-head">
      <div><small>Hola 👋</small><h1>Mi BIONFC</h1><p>Editá tus tarjetas y chapitas desde un solo lugar.</p></div>
      {!!pages?.length && <Link className="mi-home-new" href="/activar">+ Activar otro producto</Link>}
    </div>    {!pages?.length ? <div className="mi-empty">
      <p>Todavía no tenés ningún producto activado con este email.</p>
      <Link className="mi-button" href="/activar">Activar mi BIONFC</Link>
    </div> : <>
    {!!cards.length && <section className="mi-product-section mi-product-cards" aria-labelledby="mi-cards-title">
      <header className="mi-product-title"><FiCreditCard aria-hidden="true" /><h2 id="mi-cards-title">Tarjetas personales</h2></header>
      <ul className="mi-contact-list">{cards.map((page) => {
      const live = page.published && !page.blocked_at;
      const cardPath = `/mi/tarjeta/${page.id}`;
      return <li key={page.id} className="mi-contact-item">
        <Link className="mi-contact-identity" href={cardPath}>
          <span className="mi-contact-avatar">{page.logo_url ? <img src={landingImageUrl(page.logo_url, 384)} alt="" /> : <FiCreditCard aria-hidden="true" />}</span>
          <span><strong>{page.business_name || "Mi tarjeta personal"}</strong><small>{page.blocked_at ? "Pausada por BIONFC" : page.published ? "Publicada" : "Pendiente de publicación"}</small></span>
        </Link>
        <div className="mi-contact-item-actions">
          {live && <a href={`/${encodeURIComponent(page.slug)}`} target="_blank" rel="noopener noreferrer"><FiEye aria-hidden="true" />Ver página</a>}
          <Link href={cardPath}><FiEdit2 aria-hidden="true" />Editar</Link>
        </div>
      </li>;
    })}</ul></section>}
    {!!pets.length && <section className="mi-product-section mi-product-pets" aria-labelledby="mi-pets-title">
      <header className="mi-product-title"><LuPawPrint aria-hidden="true" /><h2 id="mi-pets-title">Chapitas para mascotas</h2></header>
      <ul className="mi-pets">{pets.map((page) => {
      const pet = parsePet(page.button_style);
      const photo = landingImageUrl(page.logo_url, 384);
      const live = page.published && !page.blocked_at;
      // Ficha incompleta: sin foto o sin ningún dato de la mascota. Lleva directo a lo que falta.
      const hasFicha = (pet.birth ? 1 : 0) + petRows(pet.about, PET_ABOUT_FIELDS).length + petRows(pet.health, PET_HEALTH_FIELDS).length + (pet.finder.trim() ? 1 : 0) > 0;
      const missing = live && !pet.lost && (!page.logo_url ? "pet" : !hasFicha ? "ficha" : "");      const publicPath = `/mascota/${encodeURIComponent(page.pet_slug || page.slug)}`;
      return <li key={page.id} className={`mi-pet${pet.lost ? " is-lost" : ""}`}>
        <Link className="mi-pet-card" href={`/mi/chapita/${page.id}`}>
          <span className="mi-pet-photo">{/* eslint-disable-next-line @next/next/no-img-element -- foto de la mascota */}{photo ? <img src={photo} alt="" style={petPhotoStyle(pet.photo)} /> : "🐾"}{pet.lost && <em className="mi-pet-badge">🚨 {petGendered(pet, "Perdido", "Perdida")}</em>}</span>
          <span className="mi-pet-copy"><strong>{page.business_name || "Sin nombre todavía"}</strong><small>{page.blocked_at ? "Pausada por BIONFC" : pet.lost ? "🚨 Aviso de perdido activo" : page.published ? "Chapita activa" : <>Sin terminar · <b>Continuar →</b></>}</small></span>
        </Link>
        {missing && <Link className="mi-pet-incomplete" href={`/mi/chapita/${page.id}?completar`}>Ficha incompleta · <b>Completar</b></Link>}
        {/* Compartir, solo si se perdió (ahí sí importa, y va arriba en rojo). Con la mascota en casa
            casi nadie la comparte: se ofrece al terminar de armarla ("Subir a mi historia"). */}
        <div className="mi-pet-actions">
          <Link href={`/mi/chapita/${page.id}`}><FiEdit2 aria-hidden="true" />Editar</Link>
          {live && pet.lost && <PetShareButton path={publicPath} petName={page.business_name || ""} lost={pet.lost} lostZone={pet.lostZone} female={petIsFemale(pet)} version={petImageVersion(pet, page.business_name || "", page.logo_url || "", page.pet_slug || page.slug)} className={pet.lost ? "is-urgent" : ""} />}
          {live && <a href={publicPath} target="_blank" rel="noopener noreferrer"><FiEye aria-hidden="true" />Ver página</a>}
          {/* Perdida: el cartel A4 para pegar en la calle. */}
          {live && pet.lost && <Link href={`/mi/chapita/${page.id}/cartel`}><FiPrinter aria-hidden="true" />Cartel</Link>}
        </div>
        {live && nueva === page.id && <MiWelcome petName={page.business_name || "tu mascota"} />}
        {completa === page.id && <MiDone complete={!missing} />}
        {/* Lo urgente, a un toque: abre el editor directo en "¿Se perdió?". */}
        {live && <Link className={`mi-lost-button${pet.lost ? " is-on" : ""}${live && nueva === page.id ? " is-highlight" : ""}`} href={`/mi/chapita/${page.id}?seccion=lost`}>{pet.lost ? "Sacar el aviso · ya volvió" : "🚨 Avisar que se perdió"}</Link>}
      </li>;
    })}</ul></section>}</>}
    {!!pages?.length && <p className="mi-hint mi-center">¿Compraste otro producto? <Link href="/activar">Activalo acá</Link>.</p>}
  </main>;
}
