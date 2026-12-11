"use client";

// Editor de la tarjeta personal del dueño (/mi/tarjeta/[id]). Es el mismo recorrido que la
// chapita (pet-editor.tsx), con sus mismas piezas visuales:
//  · Primera vez: 3 pasos (foto, nombre y a qué te dedicás, WhatsApp); el último publica.
//  · "¡Ya funciona!": pasos opcionales (diseño, redes, más contactos), cada uno con "Saltear", y
//    el final con "Guardá tu acceso" y compartir.
//  · Después: el menú (Compartir arriba, y Vos · Contacto · Redes y links · Diseño), cada opción
//    en su pantalla con "Cancelar · Guardar".
// En Diseño: plantilla, colores y portada (un dibujo o una foto propia), con cardDesign.
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { LuEye, LuLayoutGrid, LuZoomIn } from "react-icons/lu";
import { FiCamera, FiImage, FiLink, FiPhone, FiShare2, FiUser } from "react-icons/fi";
import { IoColorPaletteOutline } from "react-icons/io5";
import { FaWhatsapp } from "react-icons/fa6";
import BioNFCLogo from "@/components/bionfc-logo";
import CopyButton from "@/components/copy-button";
import LandingRenderer from "@/components/landing-renderer";
import { ToastBubble } from "@/components/toast";
import AccountMenu from "@/app/mi/account-menu";
import PetPhotoAdjust from "@/app/admin/landings/[id]/mascota/pet-photo-adjust";
import { Field, PhoneStatus } from "@/app/admin/landings/[id]/mascota/pet-editor-fields";
import { compressImage } from "@/lib/compress-image";
import { uploadPetPhoto } from "@/lib/pet-photo-upload";
import { cleanPhoneInput, normalizePhone, petPhoneProblem, petPhotoStyle, phoneForInput, type PetPhotoPlacement } from "@/lib/pet";
import { CONTACT_SIMPLE_LOOKS } from "@/lib/contact-simple-looks";
import { CONTACT_LOOKS } from "@/lib/contact-looks";
import { CARD_COVERS, CARD_SOCIALS, COVER_PHOTO, TEMPLATE_COLORS, cardDesign, coverFrame, type CardDraft } from "./card-data";
import { recommendedContactCoverPattern } from "@/lib/landing-catalog";
import { saveMyCard } from "./card-actions";

type Panel = "you" | "contact" | "social" | "look";
type AfterStep = "look" | "social" | "more";
type Screen = { name: "setup"; step: 0 | 1 | 2 } | { name: "ready" } | { name: "after"; step: AfterStep } | { name: "done" } | { name: "menu" } | { name: "panel"; panel: Panel } | { name: "share" };
const AFTER_STEPS: AfterStep[] = ["look", "social", "more"];
const PANELS: Record<Panel, { label: string; icon: ReactNode }> = {
  you: { label: "Vos", icon: <FiUser /> },
  contact: { label: "Contacto", icon: <FiPhone /> },
  social: { label: "Redes y links", icon: <FiLink /> },
  look: { label: "Diseño", icon: <IoColorPaletteOutline /> },
};
type PreviewProps = Pick<ComponentProps<typeof LandingRenderer>, "landing" | "actions">;
type PhotoState = { url: string; placement: PetPhotoPlacement };

export default function CardEditor({ id, slug, host, email, published: initialPublished, blocked, initialCard, initialPhoto, initialCoverUrl, photoRadius, previewLanding, previewActions }: {
  id: string;
  slug: string;
  host: string;
  email: string;
  published: boolean;
  blocked: boolean;
  initialCard: CardDraft;
  initialPhoto: PhotoState;
  initialCoverUrl: string;
  photoRadius: string;
  previewLanding: PreviewProps["landing"];
  previewActions: PreviewProps["actions"];
}) {
  const router = useRouter();
  const [published, setPublished] = useState(initialPublished);
  const [screen, setScreen] = useState<Screen>(initialPublished ? { name: "menu" } : { name: "setup", step: 0 });
  const [saved, setSaved] = useState(initialCard);
  const [card, setCard] = useState(initialCard);
  const [savedPhoto, setSavedPhoto] = useState(initialPhoto);
  const [photo, setPhoto] = useState(initialPhoto);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [cover, setCover] = useState<{ url: string; file: File | null }>({ url: initialCoverUrl, file: null });
  const [savedCoverUrl, setSavedCoverUrl] = useState(initialCoverUrl);
  const coverInput = useRef<HTMLInputElement>(null);
  const [coverAdjusting, setCoverAdjusting] = useState(false);
  const uploadedCover = useRef<{ file: File; path: string } | null>(null);
  const [candidate, setCandidate] = useState<{ file: File; url: string } | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ key: number; message: string; isError?: boolean } | null>(null);
  const [bigOpen, setBigOpen] = useState(false);
  const bigPreview = useRef<HTMLDialogElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const uploaded = useRef<{ file: File; path: string } | null>(null);
  const controls = useRef<HTMLDivElement>(null);
  const publicPath = `/${slug}`;
  const name = card.name.trim();
  const change = (patch: Partial<CardDraft>) => setCard((current) => ({ ...current, ...patch }));
  const setSocial = (type: keyof CardDraft["socials"], value: string) => setCard((current) => ({ ...current, socials: { ...current.socials, [type]: value } }));
  const toast = (message: string, isError = false) => setNotice({ key: Date.now(), message, isError });
  const go = (next: Screen) => {
    setError("");
    setScreen(next);
    requestAnimationFrame(() => controls.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };

  async function pickPhoto(file?: File) {
    if (!file) return;
    setPreparing(true);
    setError("");
    try {
      const image = await compressImage(file, 900, 0.85);
      if (!["image/jpeg", "image/png", "image/webp"].includes(image.type) || image.size > 4 * 1024 * 1024) { setError("Elegí una foto JPG, PNG o WebP de hasta 4 MB."); return; }
      setCandidate({ file: image, url: URL.createObjectURL(image) });
      setAdjusting(true);
    } catch { setError("No pudimos abrir esa foto. Probá con otra."); }
    finally { setPreparing(false); }
  }
  // Foto de portada: más ancha que la de perfil y sin ajuste (se ve recortada al centro).
  async function pickCover(file?: File) {
    if (!file) return;
    setPreparing(true);
    setError("");
    try {
      const image = await compressImage(file, 1600, 0.85);
      if (!["image/jpeg", "image/png", "image/webp"].includes(image.type) || image.size > 4 * 1024 * 1024) { setError("Elegí una foto JPG, PNG o WebP de hasta 4 MB."); return; }
      setCover({ url: URL.createObjectURL(image), file: image });
      change({ cover: COVER_PHOTO, coverPlace: { x: 50, y: 50, zoom: 1 } });
      setCoverAdjusting(true);
    } catch { setError("No pudimos abrir esa foto. Probá con otra."); }
    finally { setPreparing(false); }
  }
  function applyPhoto(placement: PetPhotoPlacement) {
    if (candidate) { setPhotoFile(candidate.file); setPhoto({ url: candidate.url, placement }); }
    else setPhoto((current) => ({ ...current, placement }));
    setCandidate(null);
    setAdjusting(false);
  }

  // Guarda todo (y publica, si se pide). Devuelve si salió bien; el error queda en pantalla.
  async function save(options: { publish?: boolean } = {}) {
    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      fd.set("id", id);
      fd.set("card", JSON.stringify(card));
      if (photoFile) {
        const path = uploaded.current?.file === photoFile ? uploaded.current.path : await uploadPetPhoto(photoFile, id).catch(() => null);
        if (!path) { setError("No pudimos subir la foto. Probá de nuevo."); return false; }
        uploaded.current = { file: photoFile, path };
        fd.set("photo_path", path);
      } else if (!photo.url && savedPhoto.url) fd.set("remove_photo", "true");
      if (photo.url) fd.set("photo", JSON.stringify(photo.placement));
      if (cover.file && card.cover === COVER_PHOTO) {
        const path = uploadedCover.current?.file === cover.file ? uploadedCover.current.path : await uploadPetPhoto(cover.file, id).catch(() => null);
        if (!path) { setError("No pudimos subir la foto de portada. Probá de nuevo."); return false; }
        uploadedCover.current = { file: cover.file, path };
        fd.set("cover_path", path);
      }
      if (options.publish) fd.set("publish", "true");
      const result = await saveMyCard(fd);
      if (!result.ok) { setError(result.error); return false; }
      setSavedCoverUrl(result.coverUrl);
      if (card.cover === COVER_PHOTO) setCover({ url: result.coverUrl, file: null });
      const nextPhoto = { url: result.photoUrl, placement: photo.placement };
      setSaved(card);
      setSavedPhoto(nextPhoto);
      setPhoto(nextPhoto);
      setPhotoFile(null);
      setPublished(result.published);
      router.refresh();
      return true;
    } catch {
      setError("No pudimos guardar. Revisá tu conexión y probá de nuevo.");
      return false;
    } finally { setSaving(false); }
  }
  async function savePanel() { if (await save()) { go({ name: "menu" }); toast("Cambios guardados"); } }
  function cancelPanel() { setCard(saved); setPhoto(savedPhoto); setPhotoFile(null); setCover({ url: savedCoverUrl, file: null }); go({ name: "menu" }); }
  async function nextAfter(step: AfterStep) {
    if (!(await save())) return;
    const following = AFTER_STEPS[AFTER_STEPS.indexOf(step) + 1];
    go(following ? { name: "after", step: following } : { name: "done" });
  }

  // La vista previa: la tarjeta real (LandingRenderer) con lo que se está escribiendo.
  const look = CONTACT_SIMPLE_LOOKS.find((item) => item.id === card.look);
  const draftActions = [...previewActions];
  const contactRows = [
    { type: "whatsapp", title: "WhatsApp", url: card.whatsapp.trim() ? normalizePhone(card.whatsapp) || card.whatsapp.trim() : "" },
    { type: "email", title: "Email", url: card.email.trim() },
    { type: "phone", title: "Teléfono", url: card.phone.trim() },
    { type: "website", title: "Mi web", url: card.website.trim() },
  ];
  for (const row of contactRows) {
    const index = draftActions.findIndex((item) => item.type === row.type);
    if (index >= 0 && row.url) draftActions[index] = { ...draftActions[index], url: row.url };
    else if (index >= 0) draftActions.splice(index, 1);
    else if (row.url) draftActions.push({ id: `draft-${row.type}`, title: row.title, type: row.type, url: row.url });
  }
  const baseStyle = (previewLanding.button_style || {}) as Record<string, unknown>;
  const ownSocials = new Set<string>(CARD_SOCIALS.map((item) => item.type));
  const otherSocials = (Array.isArray(baseStyle.quickSocials) ? baseStyle.quickSocials : []).filter((item: { type?: string }) => !ownSocials.has(String(item?.type)));
  const design = cardDesign(previewLanding, { ...card, name: name || "Tu nombre" });
  const draftLanding = {
    ...previewLanding,
    ...design,
    business_name: name || "Tu nombre",
    description: card.company,
    logo_url: photo.url,
    cover_image_url: card.cover === COVER_PHOTO ? cover.url : previewLanding.cover_image_url,
    logo_style: { ...design.logo_style, ...photo.placement },
    button_style: {
      ...design.button_style,
      quickSocials: [...CARD_SOCIALS.filter((item) => card.socials[item.type].trim()).map((item) => ({ type: item.type, url: card.socials[item.type].trim() })), ...otherSocials],
    },
  };
  // La forma de la foto depende de la plantilla.
  const frameRadius = design.logo_style.shape === "round" ? "50%" : design.logo_style.shape === "sharp" ? "0" : design.logo_style.shape ? "22%" : photoRadius;
  const template = CONTACT_LOOKS.find((item) => item.id === card.template);
  const visibleActions = draftActions.filter((item) => item.type === "info" || item.type === "promo" || item.url?.trim());
  const preview = <LandingRenderer landing={draftLanding} actions={visibleActions} editorPreview />;
  const openBig = () => { setBigOpen(true); bigPreview.current?.showModal(); };
  // En los pasos (pantalla enfocada) la vista de arriba se oculta en el celular: va una chiquita acá.
  const miniPreview = <div className="pet-mini pet-celebrate-mini" role="button" tabIndex={0} aria-label="Ver la tarjeta en grande" onClick={openBig} onKeyDown={(event) => { if (event.key === "Enter") openBig(); }}>
    <div className="pet-mini-screen" inert>{preview}</div>
  </div>;

  const photoButton = (label: string) => <button type="button" className="pet-wizard-photo" style={{ borderRadius: frameRadius }} onClick={() => photoInput.current?.click()} aria-label={photo.url ? "Cambiar foto" : "Elegir foto"}>
    {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local */}
    {preparing ? <span><i className="spin" aria-hidden="true" />Preparando foto…</span> : photo.url ? <img src={photo.url} alt="" style={petPhotoStyle(photo.placement)} /> : <span><b aria-hidden="true"><FiCamera /></b>{label}</span>}
  </button>;
  const photoLinks = photo.url && <div className="pet-wizard-links">
    <button type="button" onClick={() => setAdjusting(true)}>Ajustar foto</button>
    <button type="button" onClick={() => photoInput.current?.click()}>Cambiar foto</button>
  </div>;
  const errorLine = error && <p className="pet-phone-warn" role="alert">{error}</p>;
  const nameFields = <>
    <Field label="Nombre y apellido"><input value={card.name} maxLength={100} autoComplete="name" autoCapitalize="words" placeholder="Ej: Lucía Ferreyra" onChange={(event) => change({ name: event.target.value })} /></Field>
    <Field label="¿A qué te dedicás? (opcional)" help="Va arriba de tu nombre."><input value={card.role} maxLength={60} autoComplete="organization-title" placeholder="Ej: Arquitecta" onChange={(event) => change({ role: event.target.value })} /></Field>
    <Field label="Empresa o estudio (opcional)"><input value={card.company} maxLength={100} autoComplete="organization" placeholder="Ej: Estudio Ferreyra" onChange={(event) => change({ company: event.target.value })} /></Field>
  </>;
  const whatsappField = <label className="pet-field"><span>WhatsApp</span><input type="tel" inputMode="tel" autoComplete="tel" value={card.whatsapp} maxLength={20} placeholder="351 555 1234" onChange={(event) => change({ whatsapp: cleanPhoneInput(event.target.value) })} /><small>Con la característica, como lo marcás siempre.</small><PhoneStatus phone={card.whatsapp} /></label>;
  const emailField = <Field label="Email (opcional)" help="Se muestra en tu tarjeta. Puede ser otro que el de tu cuenta."><input type="email" inputMode="email" autoComplete="email" value={card.email} maxLength={254} placeholder="tu@email.com" onChange={(event) => change({ email: event.target.value })} /></Field>;
  const phoneField = <Field label="Teléfono para llamar (opcional)" help="Si es otro que el WhatsApp. Si es el mismo, dejalo vacío."><input type="tel" inputMode="tel" autoComplete="tel" value={card.phone} maxLength={40} placeholder="351 422 1234" onChange={(event) => change({ phone: event.target.value })} /></Field>;
  const socialFields = <>
    {CARD_SOCIALS.map((item) => <Field key={item.type} label={item.label}><input value={card.socials[item.type]} maxLength={300} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder={item.placeholder} onChange={(event) => setSocial(item.type, event.target.value)} /></Field>)}
    <Field label="Tu página web"><input value={card.website} maxLength={300} inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="tuweb.com" onChange={(event) => change({ website: event.target.value })} /></Field>
  </>;
  // Diseño: la plantilla (una tarjetita con sus colores), colores encima y la portada.
  const templateGrid = <div className="card-template-grid" role="group" aria-label="Plantilla">{CONTACT_LOOKS.map((item) => <button type="button" key={item.id} className={card.template === item.id ? "active" : ""} aria-pressed={card.template === item.id} onClick={() => change({ template: item.id, look: "", cover: card.cover === COVER_PHOTO ? COVER_PHOTO : recommendedContactCoverPattern(item.id) })}>
    <span className="card-template-swatch" style={{ background: item.backdrop }} aria-hidden="true">
      <span style={{ background: item.surface }}><i style={{ background: item.accent }} /><b style={{ background: item.ink }} /><b style={{ background: item.secondary, width: "40%" }} /></span>
    </span>
    <strong>{item.name}</strong>
  </button>)}</div>;
  const colorGrid = <div className="pet-look-grid card-color-grid" role="group" aria-label="Colores">
    {template && <button type="button" className={card.look === "" || card.look === TEMPLATE_COLORS ? "active" : ""} aria-pressed={card.look === "" || card.look === TEMPLATE_COLORS} onClick={() => change({ look: saved.look && saved.template === card.template ? TEMPLATE_COLORS : "" })}><span style={{ background: `linear-gradient(135deg, ${template.backdrop} 0 58%, ${template.accent} 58% 100%)` }} /><small>Original</small></button>}
    {CONTACT_SIMPLE_LOOKS.map((item) => <button type="button" key={item.id} className={card.look === item.id ? "active" : ""} aria-pressed={card.look === item.id} onClick={() => change({ look: item.id })}><span style={{ background: `linear-gradient(135deg, ${item.background} 0 58%, ${item.accent} 58% 100%)` }} /><small>{item.name}</small></button>)}
  </div>;
  // Portada: una foto propia (arriba, grande) o uno de los dibujos de la plantilla.
  const coverIsPhoto = card.cover === COVER_PHOTO;
  const coverChoice = <>
    <button type="button" className={`card-cover-photo${coverIsPhoto ? " active" : ""}`} aria-pressed={coverIsPhoto} onClick={() => cover.url && !coverIsPhoto ? change({ cover: COVER_PHOTO }) : coverInput.current?.click()}>
      {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local */}
      {cover.url ? <img src={cover.url} alt="" /> : <span aria-hidden="true"><FiImage /></span>}
      <span><strong>{coverIsPhoto ? "Tu foto de portada" : cover.url ? "Usar mi foto" : "Poner una foto"}</strong><small>{coverIsPhoto ? "Tocá para cambiarla" : "Un paisaje, tu local, tu trabajo…"}</small></span>
    </button>
    {coverIsPhoto && cover.url && <div className="pet-wizard-links card-cover-links">
      <button type="button" onClick={() => setCoverAdjusting(true)}>Encuadrar portada</button>
      <button type="button" onClick={() => coverInput.current?.click()}>Cambiar foto</button>
    </div>}
    <div className="pet-choice card-cover-choice" role="group" aria-label="Dibujo de portada">{CARD_COVERS.map((item) => <button type="button" key={item.id} className={card.cover === item.id ? "active" : ""} aria-pressed={card.cover === item.id} onClick={() => change({ cover: item.id })}>{item.label}</button>)}</div>
  </>;
  const designControls = <div className="card-design">
    <h3 className="card-design-label">Plantilla</h3>
    {templateGrid}
    <h3 className="card-design-label">Colores</h3>
    {colorGrid}
    <h3 className="card-design-label">Portada</h3>
    {coverChoice}
  </div>;
  const whatsappOk = Boolean(card.whatsapp.trim()) && !petPhoneProblem(card.whatsapp);

  // Menú: qué tiene cada opción y, en color, lo que conviene agregar.
  const socialCount = CARD_SOCIALS.filter((item) => card.socials[item.type].trim()).length + (card.website.trim() ? 1 : 0);
  const rows: { id: Panel; preview: string; status?: string }[] = [
    { id: "you", preview: [name || "Sin nombre", card.role.trim()].filter(Boolean).join(" · "), ...(!photo.url ? { status: "Agregar foto" } : {}) },
    { id: "contact", preview: [card.whatsapp.trim() ? phoneForInput(card.whatsapp) : "", card.email.trim()].filter(Boolean).join(" · ") || "Sin contacto", ...(!card.email.trim() ? { status: "Agregar email" } : {}) },
    { id: "social", preview: socialCount ? CARD_SOCIALS.filter((item) => card.socials[item.type].trim()).map((item): string => item.label).concat(card.website.trim() ? ["Web"] : []).join(" · ") : "Instagram, LinkedIn, tu web", ...(!socialCount ? { status: "Agregar" } : {}) },
    { id: "look", preview: [template?.name, look?.name].filter(Boolean).join(" · ") || "Como la entregamos" },
  ];

  return <div className={`pet-editor card-ed${screen.name !== "menu" ? " is-focused" : ""}`}>
    <header className="pet-editor-top is-owner">
      <Link href="/mi" className="pet-top-logo" aria-label="BIONFC · Mi BIONFC"><BioNFCLogo /></Link>
      <div className="pet-editor-portal-wrap"><Link className="pet-editor-portal" href="/mi" aria-label="Ir a Mi BIONFC"><LuLayoutGrid aria-hidden="true" /><span>Mi BIONFC</span></Link></div>
      <span className="pet-top-crumb" aria-hidden="true">›</span>
      <strong className="pet-top-name">{name || "Tu tarjeta"}</strong>
      {email && <div className="pet-top-account"><AccountMenu email={email} /></div>}
    </header>
    {blocked && <p className="pet-editor-note is-danger">BIONFC pausó esta tarjeta y por ahora no se muestra. Podés seguir editando tus datos.</p>}

    <div className="pet-ed">
      <input ref={photoInput} type="file" accept="image/*" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void pickPhoto(file); }} />
      <input ref={coverInput} type="file" accept="image/*" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void pickCover(file); }} />
      <div className="pet-ed-preview">
        <div className="pet-mini is-static" aria-label="Así se ve tu tarjeta"><div className="pet-mini-screen" style={{ overflowY: "auto" }} inert>{preview}</div></div>
        <div className="pet-summary">
          <strong>{name || "Tu tarjeta"}</strong>
          <span className={`pet-summary-state${blocked ? " is-off" : published ? " is-on" : ""}`}>{blocked ? "Pausada" : published ? "Publicada" : "Sin publicar"}</span>
          <div className="pet-summary-actions"><button type="button" className="pet-summary-btn" onClick={() => { setBigOpen(true); bigPreview.current?.showModal(); }}><LuZoomIn aria-hidden="true" />Ver en grande</button></div>
        </div>
        <div className="pet-stage-actions">
          <button type="button" className="pet-summary-btn" onClick={() => { setBigOpen(true); bigPreview.current?.showModal(); }}><LuZoomIn aria-hidden="true" />Ver en grande</button>
          {published && <a className="pet-summary-btn" href={publicPath} target="_blank" rel="noopener noreferrer"><LuEye aria-hidden="true" />Ver mi tarjeta</a>}
        </div>
      </div>

      <div className="pet-ed-controls" ref={controls}>
        {screen.name === "setup" && <section className="pet-wizard">
          <div className="pet-wizard-head">
            {screen.step > 0 ? <button type="button" className="pet-wizard-back" onClick={() => go({ name: "setup", step: (screen.step - 1) as 0 | 1 })}>← Atrás</button> : <span />}
            <span className="pet-wizard-count">Paso {screen.step + 1} de 3</span>
          </div>
          <div className="pet-wizard-progress" aria-hidden="true"><span style={{ width: `${((screen.step + 1) / 3) * 100}%` }} /></div>
          {screen.step === 0 && <>
            <h2>Subí una foto tuya</h2>
            <p className="pet-wizard-lead">Así te reconocen cuando abren tu tarjeta. Podés cambiarla cuando quieras.</p>
            {photoButton("Tocá para elegir")}
            {errorLine}
            {photo.url
              ? <><button type="button" className="pet-step-next" onClick={() => go({ name: "setup", step: 1 })}>Siguiente →</button>{photoLinks}</>
              : <><button type="button" className="pet-step-next" onClick={() => photoInput.current?.click()}>Elegir foto</button><div className="pet-wizard-links"><button type="button" onClick={() => go({ name: "setup", step: 1 })}>Saltear por ahora</button></div></>}
          </>}
          {screen.step === 1 && <>
            <h2>¿Cómo te llamás?</h2>
            <p className="pet-wizard-lead">Es lo que se lee en grande al abrir tu tarjeta.</p>
            {nameFields}
            <button type="button" className="pet-step-next" disabled={!name} onClick={() => go({ name: "setup", step: 2 })}>{name ? "Siguiente →" : "Escribí tu nombre"}</button>
          </>}
          {screen.step === 2 && <>
            <h2>¿A qué WhatsApp te escriben?</h2>
            <p className="pet-wizard-lead">Va a ser el botón principal de tu tarjeta y queda en el contacto que guardan en su agenda.</p>
            {whatsappField}
            {emailField}
            {errorLine}
            <button type="button" className="pet-step-next is-publish" disabled={!whatsappOk || saving} onClick={async () => { if (await save({ publish: true })) go({ name: "ready" }); }}>{saving ? <><i className="spin" aria-hidden="true" />Publicando…</> : whatsappOk ? "Publicar mi tarjeta" : "Falta un WhatsApp válido"}</button>
            <p className="pet-wizard-note">Quien la abra va a ver tu foto, tu nombre y los botones para contactarte. El email de tu cuenta no se muestra.</p>
          </>}
        </section>}

        {screen.name === "ready" && <section className="pet-wizard pet-celebrate is-ready">
          <div className="pet-wizard-progress is-done" aria-hidden="true"><span style={{ width: "100%" }} /></div>
          <div className="pet-celebrate-mark" aria-hidden="true">🎉</div>
          <h2>¡Tu tarjeta ya funciona!</h2>
          <p className="pet-wizard-lead">Lo esencial está listo. Te recomendamos elegir los colores y sumar tus redes.</p>
          <button type="button" className="pet-step-next pet-ficha-cta" onClick={() => go({ name: "after", step: "look" })}>
            <span className="pet-ficha-icon" aria-hidden="true"><FiUser /></span>
            <span className="pet-ficha-copy">Completar mi tarjeta<small>3 pasos cortitos · diseño, redes y más contactos</small></span>
            <span className="pet-ficha-arrow" aria-hidden="true">→</span>
          </button>
          <button type="button" className="pet-celebrate-home" onClick={() => router.push("/mi")}>Lo hago después</button>
          <p className="pet-celebrate-try"><span aria-hidden="true">📱</span><span><b>Probala:</b> acercá tu celular a la tarjeta o escaneá su QR.</span></p>
        </section>}

        {screen.name === "after" && <section className="pet-wizard">
          <div className="pet-wizard-head">
            <button type="button" className="pet-wizard-back" onClick={() => { const index = AFTER_STEPS.indexOf(screen.step); go(index ? { name: "after", step: AFTER_STEPS[index - 1] } : { name: "ready" }); }}>← Atrás</button>
            <span className="pet-wizard-count">Opcional · {AFTER_STEPS.indexOf(screen.step) + 1} de {AFTER_STEPS.length}</span>
          </div>
          <div className="pet-wizard-progress" aria-hidden="true"><span style={{ width: `${((AFTER_STEPS.indexOf(screen.step) + 1) / AFTER_STEPS.length) * 100}%` }} /></div>
          {screen.step === "look" && <><h2>Elegí el estilo de tu tarjeta</h2><p className="pet-wizard-lead">Una plantilla y, si querés, otros colores o una foto de portada. Podés cambiarlo cuando quieras.</p>{miniPreview}{designControls}</>}
          {screen.step === "social" && <><h2>¿Dónde más te encuentran?</h2><p className="pet-wizard-lead">Aparecen como íconos en tu tarjeta. En Instagram y TikTok alcanza con tu usuario. Lo que quede vacío no se muestra.</p>{socialFields}</>}
          {screen.step === "more" && <><h2>¿Otro dato de contacto?</h2><p className="pet-wizard-lead">Un email para escribirte o un teléfono para llamarte.</p>{emailField}{phoneField}</>}
          {errorLine}
          <button type="button" className="pet-step-next" disabled={saving} onClick={() => nextAfter(screen.step)}>{saving ? <><i className="spin" aria-hidden="true" />Guardando…</> : screen.step === "more" ? "Terminar →" : "Siguiente →"}</button>
          <button type="button" className="pet-celebrate-home" disabled={saving} onClick={() => { if (screen.step === "look") { change({ template: saved.template, look: saved.look, cover: saved.cover, coverPlace: saved.coverPlace }); setCover({ url: savedCoverUrl, file: null }); } if (screen.step === "social") setCard((current) => ({ ...current, socials: saved.socials, website: saved.website })); if (screen.step === "more") setCard((current) => ({ ...current, email: saved.email, phone: saved.phone })); const index = AFTER_STEPS.indexOf(screen.step); go(AFTER_STEPS[index + 1] ? { name: "after", step: AFTER_STEPS[index + 1] } : { name: "done" }); }}>Saltear</button>
        </section>}

        {screen.name === "done" && <section className="pet-wizard pet-celebrate is-done">
          <div className="pet-wizard-progress is-done" aria-hidden="true"><span style={{ width: "100%" }} /></div>
          <div className="pet-celebrate-mark" aria-hidden="true">🎉</div>
          <h2>¡Tu tarjeta está lista!</h2>
          <p className="pet-wizard-lead">Mandásela a tus clientes o mostrales el QR.</p>
          <ShareOptions url={`https://${host}${publicPath}`} name={name} />
          <AccessCard host={host} />
          <Link className="pet-done-card" href="/mi">
            <span className="pet-done-paw" aria-hidden="true"><LuLayoutGrid /></span>
            <span><strong>Listo, ir a Mi BIONFC</strong><small>Editar o compartir tu tarjeta cuando quieras</small></span>
            <span className="pet-done-arrow" aria-hidden="true">→</span>
          </Link>
        </section>}

        {screen.name === "share" && <section className="pet-form">
          <div className="pet-form-bar"><button type="button" onClick={() => go({ name: "menu" })}>← Volver</button><strong>Compartir</strong><span aria-hidden="true" /></div>
          <ShareOptions url={`https://${host}${publicPath}`} name={name} />
        </section>}

        {screen.name === "menu" && <>
          {!published && !blocked && <div className="pet-ed-intro is-ready"><span>Todavía no está publicada. Quien la abra verá tus datos y tu WhatsApp.</span><button type="button" className="pet-step-next is-publish" disabled={saving || !name} onClick={async () => { if (await save({ publish: true })) toast("Tarjeta publicada"); }}>{saving ? <><i className="spin" aria-hidden="true" />Publicando…</> : "Publicar mi tarjeta"}</button></div>}
          {errorLine}
          {published && <button type="button" className="pet-lost-card card-share-card" onClick={() => go({ name: "share" })}>
            <span aria-hidden="true"><FiShare2 /></span>
            <span><strong>Compartir mi tarjeta</strong><small>Por WhatsApp, link o QR en pantalla</small></span>
            <b>Compartir</b>
          </button>}
          <ul className="pet-menu">{rows.map((row) => <li key={row.id}>
            <button type="button" className="pet-menu-row" onClick={() => go({ name: "panel", panel: row.id })}>
              <span className="pet-menu-icon" aria-hidden="true">{PANELS[row.id].icon}</span>
              <span className="pet-menu-label">{PANELS[row.id].label}<small className="card-menu-preview">{row.preview}</small></span>
              {row.status && <span className="pet-menu-status is-add">{row.status}</span>}
              {row.id === "look" && (look || template) && <span className="pet-menu-swatch" aria-hidden="true" style={{ background: look ? `linear-gradient(135deg, ${look.background} 0 58%, ${look.accent} 58% 100%)` : `linear-gradient(135deg, ${template?.backdrop} 0 58%, ${template?.accent} 58% 100%)` }} />}
              <span className="pet-menu-go" aria-hidden="true">›</span>
            </button>
          </li>)}</ul>
        </>}

        {screen.name === "panel" && <section className="pet-form">
          <div className="pet-form-bar">
            <button type="button" onClick={cancelPanel} disabled={saving}>Cancelar</button>
            <strong>{PANELS[screen.panel].label}</strong>
            <button type="button" className="is-save" onClick={savePanel} disabled={saving || !name} aria-label={saving ? "Guardando" : undefined}>{saving ? <i className="spin" aria-hidden="true" /> : "Guardar"}</button>
          </div>
          {screen.panel === "you" && <>
            <div className="pet-photo-field">
              <button type="button" className="pet-photo-thumb" style={{ borderRadius: frameRadius }} onClick={() => photoInput.current?.click()} aria-label={photo.url ? "Cambiar foto" : "Subir foto"}>{/* eslint-disable-next-line @next/next/no-img-element -- vista previa local */}{photo.url ? <img src={photo.url} alt="" style={petPhotoStyle(photo.placement)} /> : <span><FiCamera /></span>}</button>
              <div>
                <button type="button" className="pet-editor-ghost" onClick={() => photoInput.current?.click()}>{preparing ? "Preparando…" : photo.url ? "Cambiar foto" : "Subir foto"}</button>
                {photo.url && <button type="button" className="pet-editor-ghost" onClick={() => setAdjusting(true)}>Ajustar foto</button>}
                {photo.url && <button type="button" className="pet-editor-link" onClick={() => { setPhoto({ url: "", placement: { x: 50, y: 50, zoom: 1 } }); setPhotoFile(null); }}>Quitar</button>}
              </div>
            </div>
            {nameFields}
          </>}
          {screen.panel === "contact" && <>{whatsappField}{emailField}{phoneField}</>}
          {screen.panel === "social" && <><p className="pet-editor-help">Aparecen como íconos en tu tarjeta. En Instagram y TikTok alcanza con tu usuario. Lo que quede vacío no se muestra.</p>{socialFields}</>}
          {screen.panel === "look" && <><p className="pet-editor-help">Cambia cómo se ve tu tarjeta. Tus datos no cambian.</p>{designControls}</>}
          {errorLine}
        </section>}
      </div>

      {coverAdjusting && cover.url && <PetPhotoAdjust src={cover.url} title="Encuadrar portada" frameRadius={12} {...coverFrame(design.cover_style)} initial={card.coverPlace} onCancel={() => setCoverAdjusting(false)} onApply={(place) => { change({ coverPlace: place }); setCoverAdjusting(false); }} />}
      {adjusting && (candidate?.url || photo.url) && <PetPhotoAdjust src={candidate?.url || photo.url} frameRadius={frameRadius} initial={candidate ? { x: 50, y: 50, zoom: 1 } : photo.placement} onCancel={() => { setAdjusting(false); setCandidate(null); }} onApply={applyPhoto} />}

      <dialog ref={bigPreview} className="pet-big" onClose={() => setBigOpen(false)} onClick={(event) => { if (event.target === bigPreview.current) bigPreview.current.close(); }} aria-label="Tu tarjeta en grande">
        {bigOpen && <>
          <div className="pet-big-bar"><strong>Así se ve tu tarjeta</strong><button type="button" onClick={() => bigPreview.current?.close()}>Cerrar ✕</button></div>
          <div className="pet-big-content" inert>{preview}</div>
        </>}
      </dialog>
    </div>
    {notice && <ToastBubble key={notice.key} message={notice.message} isError={notice.isError} onDone={() => setNotice(null)} />}
  </div>;
}

// Compartir: WhatsApp (elige a quién), copiar el link, el menú del celular y el QR en pantalla.
function ShareOptions({ url, name }: { url: string; name: string }) {
  const [qr, setQr] = useState("");
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
    QRCode.toDataURL(url, { margin: 1, width: 480, errorCorrectionLevel: "M" }).then(setQr).catch(() => setQr(""));
  }, [url]);
  const text = `${name ? `${name} · ` : ""}Mi tarjeta: ${url}`;
  return <div className="card-share">
    <a className="pet-share-option" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
      <span className="pet-share-thumb is-icon card-share-wa"><FaWhatsapp aria-hidden="true" /></span>
      <span><strong>Mandarla por WhatsApp</strong><small>Elegís a quién en tu WhatsApp</small></span>
    </a>
    {canShare && <button type="button" className="pet-share-option" onClick={() => navigator.share({ title: name || "Mi tarjeta", url }).catch(() => {})}>
      <span className="pet-share-thumb is-icon"><FiShare2 aria-hidden="true" /></span>
      <span><strong>Más opciones</strong><small>Mail, mensajes y otras apps</small></span>
    </button>}
    <div className="card-share-link"><span>{url.replace(/^https?:\/\//, "")}</span><CopyButton text={url} label="Copiar link" /></div>
    {qr && <figure className="card-share-qr">
      {/* eslint-disable-next-line @next/next/no-img-element -- QR armado en el celular */}
      <img src={qr} alt={`QR de tu tarjeta: ${url}`} />
      <figcaption>Mostrá este QR para que lo escaneen con la cámara</figcaption>
    </figure>}
  </div>;
}

// "Guardá tu acceso": cómo volver a editarla (como en la chapita).
function AccessCard({ host }: { host: string }) {
  const portal = `https://${host}/mi`;
  return <div className="pet-access">
    <strong>📌 Guardá tu acceso</strong>
    <p>Para editarla, entrá a <b>{host}/mi</b> con tu email. Mandátelo y lo tenés siempre a mano:</p>
    <a className="pet-access-wa" href={`https://wa.me/?text=${encodeURIComponent(`Mi acceso para editar mi tarjeta BIONFC: ${portal} (entro con mi email)`)}`} target="_blank" rel="noopener noreferrer">💬 Mandármelo por WhatsApp</a>
    <CopyButton text={portal} label="Copiar link" className="pet-access-copy" />
  </div>;
}
