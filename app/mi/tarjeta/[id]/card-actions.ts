"use server";

// Guarda la tarjeta personal desde el editor simple del dueño (card-editor.tsx), igual que
// saveMyPet con la chapita: llega todo junto, se valida acá y devuelve ok o el error para mostrar
// (sin redirigir, así el editor sigue en la pantalla que corresponde).
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidateLandingPage } from "@/lib/landing-cache";
import { publishUpdate } from "@/lib/landing-plan";
import { isPlausiblePhone, normalizeUrl, parseQuickSocials } from "@/lib/landing-catalog";
import { phoneFromInput } from "@/lib/contact-card";
import { normalizePhone, petPhoneProblem } from "@/lib/pet";
import { deleteReplacedPetPhoto, validPetPhotoPath } from "@/lib/pet-photo";
import { CARD_SOCIALS, COVER_PHOTO, cardDesign, cardPlace, type CardDraft, type CardSaveResult } from "./card-data";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function saveMyCard(fd: FormData): Promise<CardSaveResult> {
  const id = String(fd.get("id") || "");
  const back = `/mi/tarjeta/${id}`;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = String(claims?.claims?.sub || "");
  if (!userId) redirect(`/mi/entrar?next=${encodeURIComponent(back)}`);
  const fail = (error: string): CardSaveResult => ({ ok: false, error });

  const { data: landing } = await supabase.from("landings")
    .select("id,slug,client_id,business_type,business_name,title_style,subtitle_style,text_color,primary_color,button_font,cover_style,cover_image_url,background_type,background_color,background_gradient_to,logo_url,logo_style,button_style,published,blocked_at,plan,expires_at")
    .eq("id", id).maybeSingle();
  if (!landing || landing.business_type !== "contact" || !landing.client_id) return fail("Esta tarjeta no pertenece a tu cuenta.");
  const { data: member } = await supabase.from("client_members")
    .select("client_id").eq("client_id", landing.client_id).eq("user_id", userId).maybeSingle();
  if (!member) return fail("Esta tarjeta no pertenece a tu cuenta.");

  let raw: Partial<CardDraft> = {};
  try { raw = JSON.parse(String(fd.get("card") || "{}")); } catch { return fail("No se pudieron leer los datos."); }
  const text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const card = {
    name: text(raw.name, 100), role: text(raw.role, 60), company: text(raw.company, 100),
    whatsapp: text(raw.whatsapp, 30), email: text(raw.email, 254), phone: text(raw.phone, 40),
    website: text(raw.website, 300), template: text(raw.template, 20), look: text(raw.look, 20), cover: text(raw.cover, 20), coverPlace: cardPlace(raw.coverPlace),
    socials: Object.fromEntries(CARD_SOCIALS.map(({ type }) => [type, text(raw.socials?.[type], 300).replace(/^@/, "")])) as CardDraft["socials"],
  };
  const publish = fd.get("publish") === "true" && !landing.published && !landing.blocked_at;

  if (!card.name) return fail("Escribí tu nombre.");
  if (card.whatsapp && petPhoneProblem(card.whatsapp)) return fail(`Revisá tu WhatsApp: ${petPhoneProblem(card.whatsapp)}`);
  if (card.email && !EMAIL.test(card.email)) return fail("Revisá tu email.");
  if (card.phone && !isPlausiblePhone(phoneFromInput(card.phone))) return fail("Revisá tu teléfono.");
  if (publish && !card.whatsapp && !card.email && !card.phone) return fail("Agregá tu WhatsApp para publicarla.");

  // La foto nueva ya la subió el celular (lib/pet-photo-upload.ts): acá llega su nombre.
  let logoUrl: string = landing.logo_url || "";
  const photoPath = String(fd.get("photo_path") || "");
  if (photoPath) {
    if (!validPetPhotoPath(photoPath, userId, landing.id)) return fail("No pudimos verificar esta foto.");
    logoUrl = supabase.storage.from("landing-assets").getPublicUrl(photoPath).data.publicUrl;
  } else if (fd.get("remove_photo") === "true") logoUrl = "";
  const placement = (() => { try { return JSON.parse(String(fd.get("photo") || "null")); } catch { return null; } })();
  // La foto de portada, igual que la de perfil.
  let coverUrl: string = landing.cover_image_url || "";
  const coverPath = String(fd.get("cover_path") || "");
  if (coverPath) {
    if (!validPetPhotoPath(coverPath, userId, landing.id)) return fail("No pudimos verificar la foto de portada.");
    coverUrl = supabase.storage.from("landing-assets").getPublicUrl(coverPath).data.publicUrl;
  }
  if (card.cover === COVER_PHOTO && !coverUrl) return fail("Elegí una foto para la portada.");

  // Contactos y web: un botón por tipo. Si se borra, se apaga (no se pierde la fila).
  const admin = createAdminClient();
  const { data: existing, error: readError } = await admin.from("actions").select("id,type,position")
    .eq("landing_id", landing.id).eq("enabled", true).order("position");
  if (readError) return fail("No pudimos cargar tus contactos. Probá de nuevo.");
  let position = Math.max(-1, ...(existing || []).map((action) => Number(action.position) || 0)) + 1;
  const rows = [
    { type: "whatsapp", title: "WhatsApp", url: card.whatsapp ? normalizePhone(card.whatsapp) : "" },
    { type: "email", title: "Email", url: card.email },
    { type: "phone", title: "Teléfono", url: card.phone ? phoneFromInput(card.phone) : "" },
    { type: "website", title: "Mi web", url: card.website ? normalizeUrl(card.website) : "" },
  ];
  for (const { type, title, url } of rows) {
    const current = existing?.find((action) => action.type === type);
    if (!current && !url) continue;
    const { error } = current
      ? await admin.from("actions").update({ url, enabled: Boolean(url) }).eq("landing_id", landing.id).eq("id", current.id)
      : await admin.from("actions").insert({ landing_id: landing.id, type, title, url, position: position++ });
    if (error) return fail("No pudimos guardar todos tus contactos. Probá de nuevo.");
  }

  const object = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const buttonStyle = object(landing.button_style);
  // Redes: los íconos de arriba de la tarjeta. Se reemplazan las de acá y se dejan las demás.
  const ownTypes = new Set<string>(CARD_SOCIALS.map(({ type }) => type));
  const quickSocials = [
    ...CARD_SOCIALS.filter(({ type }) => card.socials[type]).map(({ type }) => ({ type, url: card.socials[type] })),
    ...parseQuickSocials(buttonStyle.quickSocials).filter((item) => !ownTypes.has(item.type)),
  ];
  // Plantilla, colores, portada y el color del nombre (igual que la vista previa del editor).
  const design = cardDesign(landing, card);
  const update: Record<string, unknown> = {
    business_name: card.name,
    description: card.company,
    ...design,
    logo_url: logoUrl,
    cover_image_url: coverUrl || null,
    button_style: { ...design.button_style, quickSocials },
    ...(placement && logoUrl ? { logo_style: { ...design.logo_style, x: bounded(placement.x, 0, 100, 50), y: bounded(placement.y, 0, 100, 50), zoom: bounded(placement.zoom, 1, 2.5, 1) } } : {}),
    ...(publish ? publishUpdate(landing, true) : {}),
  };
  const { data: updated, error } = await admin.from("landings").update(update)
    .eq("id", landing.id).eq("client_id", landing.client_id).eq("business_type", "contact").select("id,published").maybeSingle();
  if (error || !updated) return fail("No pudimos guardar la tarjeta. Probá de nuevo.");
  // Las fotos reemplazadas (perfil, o portada por otra portada) se borran del storage. Si pasan
  // de foto a dibujo, la foto de portada queda guardada para poder volver a usarla.
  await deleteReplacedPetPhoto(landing.logo_url, logoUrl, landing.id);
  if (coverPath) await deleteReplacedPetPhoto(landing.cover_image_url, coverUrl, landing.id);
  revalidatePath(back);
  revalidatePath("/mi");
  if (landing.slug) revalidateLandingPage(landing.slug);
  return { ok: true, published: Boolean(updated.published), photoUrl: logoUrl, coverUrl };
}

function bounded(value: unknown, min: number, max: number, fallback: number) {
  const number = typeof value === "number" ? value : NaN;
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}
