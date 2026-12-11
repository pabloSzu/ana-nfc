"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidateLandingPage } from "@/lib/landing-cache";
import { buttonsMissingLink } from "@/lib/business-templates";
import { parseButtonExtra } from "@/lib/button-extras";
import { phoneFromInput } from "@/lib/contact-card";
import { normalizeUrl, isPlausiblePhone, AUTO_COLORS, businessProfiles, buildActionLink } from "@/lib/landing-catalog";

const hexColor = /^#[0-9a-f]{6}$/i;

// Fotos que trae una plantilla: las de ejemplo de BIONFC (archivos del propio sitio) o las de una
// plantilla propia (subidas por el mismo usuario, en su carpeta). No se vuelven a subir: se guarda
// la misma dirección. Nunca se acepta una URL de otro usuario ni externa.
function templateImage(value: FormDataEntryValue | null, userId: string): string | undefined {
  const path = String(value || "");
  if (!path || path.includes("..")) return undefined;
  if (/^\/(templates|marketing)\/[\w./-]+\.(svg|jpe?g|png|webp)$/i.test(path)) return path;
  return isOwnAsset(path, userId) ? path : undefined;
}

function isOwnAsset(value: string, userId: string): boolean {
  try {
    const asset = new URL(value);
    const project = new URL(String(process.env.NEXT_PUBLIC_SUPABASE_URL || ""));
    return asset.origin === project.origin && asset.pathname.startsWith(`/storage/v1/object/public/landing-assets/${userId}/`);
  } catch {
    return false;
  }
}
function color(value: FormDataEntryValue | null, fallback: string) {
  const candidate = String(value || "");
  return hexColor.test(candidate) ? candidate : fallback;
}

async function auth() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = String(data?.claims?.sub || "");
  if (error || !userId) redirect("/admin/login");
  return { supabase, user: { id: userId } };
}

const validTypes = ["promo", "info", "whatsapp", "instagram", "tiktok", "facebook", "linkedin", "website", "email", "phone", "maps", "review", "youtube", "spotify", "mercadopago", "calendar", "telegram", "cv", "url"];

const validFontsIdentity = ["modern", "classic", "friendly", "minimal"];
const validFonts = ["modern", "classic", "friendly", "minimal"];

function parseJson(raw: FormDataEntryValue | null): Record<string, unknown> {
  try { return JSON.parse(String(raw || "{}")); } catch { return {}; }
}

function isOwnedButtonIconUrl(value: string, userId: string, landingId: string): boolean {
  if (!value) return true;
  try {
    const asset = new URL(value);
    const project = new URL(String(process.env.NEXT_PUBLIC_SUPABASE_URL || ""));
    // El ícono puede venir de otra página del mismo usuario (una plantilla propia).
    return asset.origin === project.origin && asset.pathname.startsWith(`/storage/v1/object/public/landing-assets/${userId}/`) && asset.pathname.includes("/button-icon-") && Boolean(landingId);
  } catch {
    return false;
  }
}

// editor-v2 works as a local draft. This is its single persistence point: identity, visual
// styles, button-zone settings and the complete ordered button list are saved together only
// when the user presses the main "Guardar cambios" button.
export async function saveDesignStyle(fd: FormData) {
  const { user } = await auth();
  const landingId = String(fd.get("landing_id") || "");
  const requestedReturnTo = String(fd.get("return_to") || "");
  const cardPath = `/mi/tarjeta/${landingId}`;
  const ownerMode = requestedReturnTo === cardPath || requestedReturnTo === `${cardPath}?diseno=1` || requestedReturnTo === "/mi";
  const returnTo = ownerMode ? requestedReturnTo
    : requestedReturnTo === "/admin" || requestedReturnTo.startsWith(`/admin/landings/${landingId}/`) ? requestedReturnTo
    : `/admin/landings/${landingId}/editor-v2`;
  const separator = returnTo.includes("?") ? "&" : "?";
  const saveFail = (message: string): never => redirect(`${returnTo}${separator}error=${encodeURIComponent(message)}`);
  const supabase = await createClient();
  const landingLookup = ownerMode
    ? supabase.from("landings").select("id,slug,template_name,client_id,business_type").eq("id", landingId).maybeSingle()
    : supabase.from("landings").select("id,slug,template_name,client_id,business_type").eq("id", landingId).eq("owner_id", user.id).maybeSingle();
  const { data: landing, error: landingError } = await landingLookup;
  if (landingError) saveFail(landingError.message);
  if (!landing) return saveFail("Landing inexistente o sin permisos.");
  if (ownerMode) {
    if (landing.business_type !== "contact" || !landing.client_id) saveFail("Esta tarjeta no se puede editar desde tu cuenta.");
    const { data: member } = await supabase.from("client_members").select("client_id").eq("client_id", landing.client_id).eq("user_id", user.id).maybeSingle();
    if (!member) saveFail("Esta tarjeta no pertenece a tu cuenta.");
  }
  // Los miembros leen por RLS pero no escriben tablas directamente. Despues de comprobar la
  // membresia usamos el cliente de servidor para persistir solo los campos del editor.
  const database = ownerMode ? createAdminClient() : supabase;
  const businessName = String(fd.get("business_name") || "").trim();
  if (!businessName) saveFail("El nombre de la landing es obligatorio.");
  const businessType = ownerMode ? "contact" : String(fd.get("business_type") || "custom");
  if (!businessProfiles.some((profile) => profile.value === businessType)) saveFail("Tipo de página inválido.");
  let requestedButtons: Array<Record<string, unknown>> = [];
  try {
    const parsed: unknown = JSON.parse(String(fd.get("buttons") || "[]"));
    if (!Array.isArray(parsed) || !parsed.every((item) => item && typeof item === "object" && !Array.isArray(item))) saveFail("No se pudieron leer los enlaces del borrador.");
    requestedButtons = parsed as Array<Record<string, unknown>>;
  } catch {
    saveFail("No se pudieron leer los enlaces del borrador.");
  }
  const pendingCvFile = fd.get("cv_file");
  for (let position = 0; position < requestedButtons.length; position++) {
    const button = requestedButtons[position];
    const type = validTypes.includes(String(button.type)) ? String(button.type) : "url";
    const title = String(button.title || "").trim();
    const value = String(button.url || "").trim();
    if (!title) saveFail(`El botón ${position + 1} necesita un nombre.`);
    if (type === "cv" && !value && !(pendingCvFile instanceof File && pendingCvFile.size > 0)) saveFail("Subí un PDF o agregá un enlace para el documento.");
    if (type === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) saveFail(`El email del botón “${title}” no parece válido.`);
    if (["whatsapp", "phone"].includes(type) && value && !isPlausiblePhone(value)) saveFail(`El número del botón “${title}” parece incompleto.`);
  }
  const backgroundType = ["color", "gradient", "image"].includes(String(fd.get("background_type")))
    ? String(fd.get("background_type"))
    : "color";
  const backgroundFile = fd.get("background_image");
  let backgroundImageUrl: string | undefined;
  if (backgroundType === "image" && backgroundFile instanceof File && backgroundFile.size > 0) {
    if (backgroundFile.size > 5 * 1024 * 1024) saveFail("La imagen no puede superar 5 MB.");
    if (!["image/jpeg", "image/png", "image/webp"].includes(backgroundFile.type)) saveFail("La imagen debe ser JPG, PNG o WEBP.");
    const extension = backgroundFile.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${user.id}/${landingId}/bg-${Date.now()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("landing-assets").upload(path, backgroundFile, { contentType: backgroundFile.type, upsert: false });
    if (uploadError) saveFail(uploadError.message);
    backgroundImageUrl = supabase.storage.from("landing-assets").getPublicUrl(path).data.publicUrl;
  } else if (fd.get("remove_background_image") === "true") {
    backgroundImageUrl = "";
  } else if (backgroundType === "image") {
    backgroundImageUrl = templateImage(fd.get("background_template_url"), user.id);
  }
  const logoFile = fd.get("logo_image");
  let logoImageUrl: string | undefined;
  if (logoFile instanceof File && logoFile.size > 0) {
    if (logoFile.size > 5 * 1024 * 1024) saveFail("El logo no puede superar 5 MB.");
    if (!["image/jpeg", "image/png", "image/webp"].includes(logoFile.type)) saveFail("El logo debe ser JPG, PNG o WEBP.");
    const extension = logoFile.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${user.id}/${landingId}/logo-${Date.now()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("landing-assets").upload(path, logoFile, { contentType: logoFile.type, upsert: false });
    if (uploadError) saveFail(uploadError.message);
    logoImageUrl = supabase.storage.from("landing-assets").getPublicUrl(path).data.publicUrl;
  } else if (fd.get("remove_logo_image") === "true") {
    logoImageUrl = "";
  } else {
    logoImageUrl = templateImage(fd.get("logo_template_url"), user.id);
  }
  const coverFile = fd.get("cover_image");
  let coverImageUrl: string | undefined;
  if (coverFile instanceof File && coverFile.size > 0) {
    if (coverFile.size > 5 * 1024 * 1024) saveFail("La foto de portada no puede superar 5 MB.");
    if (!["image/jpeg", "image/png", "image/webp"].includes(coverFile.type)) saveFail("La foto de portada debe ser JPG, PNG o WEBP.");
    const extension = coverFile.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${user.id}/${landingId}/cover-${Date.now()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("landing-assets").upload(path, coverFile, { contentType: coverFile.type, upsert: false });
    if (uploadError) saveFail(uploadError.message);
    coverImageUrl = supabase.storage.from("landing-assets").getPublicUrl(path).data.publicUrl;
  } else if (fd.get("remove_cover_image") === "true") {
    coverImageUrl = "";
  } else {
    coverImageUrl = templateImage(fd.get("cover_template_url"), user.id);
  }
  const cvFile = fd.get("cv_file");
  let cvUploadedUrl: string | undefined;
  if (cvFile instanceof File && cvFile.size > 0) {
    if (cvFile.size > 10 * 1024 * 1024) saveFail("El PDF no puede superar 10 MB.");
    if (!/\.pdf$/i.test(cvFile.name) || (cvFile.type && cvFile.type !== "application/pdf")) saveFail("El documento debe ser un archivo PDF.");
    const signature = new TextDecoder().decode(await cvFile.slice(0, 5).arrayBuffer());
    if (signature !== "%PDF-") saveFail("El archivo no parece ser un PDF válido.");
    const path = `${user.id}/${landingId}/cv-${Date.now()}.pdf`;
    const { error: uploadError } = await supabase.storage.from("landing-assets").upload(path, cvFile, { contentType: "application/pdf", upsert: false });
    if (uploadError) saveFail(uploadError.message);
    cvUploadedUrl = supabase.storage.from("landing-assets").getPublicUrl(path).data.publicUrl;
  }
  const landingUpdate: Record<string, unknown> = {
    business_name: businessName,
    business_type: businessType,
    description: String(fd.get("description") || "").trim(),
    primary_color: color(fd.get("primary_color"), "#1f2937"),
    background_type: backgroundType,
    background_color: color(fd.get("background_color"), "#f7f5f0"),
    background_gradient_to: color(fd.get("background_gradient_to"), "#a6c1ee"),
    text_color: color(fd.get("text_color"), "#ffffff"),
    text_panel: fd.get("text_panel") === "on",
    text_panel_color: color(fd.get("text_panel_color"), "#000000"),
    font_pair: validFontsIdentity.includes(String(fd.get("font_pair"))) ? String(fd.get("font_pair")) : "modern",
    button_font: validFonts.includes(String(fd.get("button_font"))) ? String(fd.get("button_font")) : "modern",
    button_style: parseJson(fd.get("button_style")),
    title_style: parseJson(fd.get("title_style")),
    subtitle_style: parseJson(fd.get("subtitle_style")),
    logo_style: parseJson(fd.get("logo_style")),
    background_style: parseJson(fd.get("background_style")),
    cover_style: parseJson(fd.get("cover_style")),
  };
  if (backgroundImageUrl !== undefined) landingUpdate.background_image_url = backgroundImageUrl;
  if (logoImageUrl !== undefined) landingUpdate.logo_url = logoImageUrl;
  if (coverImageUrl !== undefined) landingUpdate.cover_image_url = coverImageUrl;
  const updateQuery = database.from("landings").update(landingUpdate).eq("id", landingId);
  const { error } = ownerMode ? await updateQuery : await updateQuery.eq("owner_id", user.id);
  if (error) saveFail(error.message);

  const { data: existing, error: existingError } = await database
    .from("actions")
    .select("id,enabled")
    .eq("landing_id", landingId);
  if (existingError) saveFail(existingError.message);
  const existingIds = new Set((existing || []).map((item) => item.id));
  const retainedIds = new Set<string>();
  // Las filas se arman y se validan TODAS antes de escribir nada. Antes cada botón se escribía
  // dentro del bucle, así que un error de validación en el botón 5 dejaba los 4 primeros ya
  // guardados y el resto no.
  const toUpdate: Record<string, unknown>[] = [];
  const toInsert: Record<string, unknown>[] = [];

  for (let position = 0; position < requestedButtons.length; position++) {
    const button = requestedButtons[position];
    const type = validTypes.includes(String(button.type)) ? String(button.type) : "url";
    const title = String(button.title || "").trim();
    if (!title) saveFail(`El botón ${position + 1} necesita un nombre.`);
    let value = type === "cv" && cvUploadedUrl ? cvUploadedUrl : String(button.url || "").trim();
    const iconUrl = String(button.icon_url || "").trim();
    if (!isOwnedButtonIconUrl(iconUrl, user.id, landingId)) saveFail(`El ícono propio del botón “${title}” no es válido.`);
    if (type === "cv" && !value && !landing?.template_name) saveFail("Subí un PDF o agregá un enlace para el documento.");
    if (type === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) saveFail(`El email del botón “${title}” no parece válido.`);
    // WhatsApp se guarda solo como número (aunque peguen un link wa.me o api.whatsapp.com): si no,
    // el link terminaba como "número" en el contacto descargable. El teléfono conserva el formato
    // que escribieron, salvo que hayan pegado un link (tel:, wa.me…).
    if (type === "whatsapp" && value) value = phoneFromInput(value).replace(/^\+/, "");
    if (type === "phone" && /^(tel:|https?:)/i.test(value)) value = phoneFromInput(value);
    if (["whatsapp", "phone"].includes(type) && value && !isPlausiblePhone(value)) saveFail(`El número del botón “${title}” parece incompleto.`);
    // Una promo puede llevar a un número de WhatsApp (ver promoHref): ese número no se toca.
    const isPromoPhone = type === "promo" && /^[+\d\s()-]+$/.test(value);
    // Instagram, TikTok y Telegram piden el usuario: se guarda el link al perfil. Antes caían en
    // la línea de abajo y quedaba "https://usuario", un botón que no abría nada.
    if (["instagram", "tiktok", "telegram"].includes(type) && value) value = buildActionLink(type, value);
    else if (!["whatsapp", "email", "phone"].includes(type) && !isPromoPhone && value && !value.startsWith("http")) value = normalizeUrl(value);
    const row = {
      landing_id: landingId,
      title,
      subtitle: String(button.subtitle || "").trim(),
      type,
      message: String(button.message || "").trim(),
      url: value,
      icon: String(button.icon || "").trim(),
      icon_url: iconUrl,
      icon_fit: button.icon_fit === "cover" ? "cover" : "contain",
      icon_scale: Math.min(1.5, Math.max(0.6, Number(button.icon_scale) || 1)),
      icon_background_color: hexColor.test(String(button.icon_background_color || "")) ? String(button.icon_background_color) : "",
      background_color: color(String(button.background_color || ""), AUTO_COLORS[type] || "#1f2937"),
      background_gradient_to: hexColor.test(String(button.background_gradient_to || "")) ? String(button.background_gradient_to) : "",
      text_color: color(String(button.text_color || ""), "#ffffff"),
      use_auto_color: button.use_auto_color !== false,
      extra: parseButtonExtra(button.extra),
      enabled: true,
      position,
    };
    const id = String(button.id || "");
    if (existingIds.has(id)) {
      retainedIds.add(id);
      toUpdate.push({ ...row, id });
    } else {
      toInsert.push({ ...row, is_generated: false, source_field: null });
    }
  }

  const removableIds = (existing || [])
    .filter((item) => item.enabled !== false && !retainedIds.has(item.id))
    .map((item) => item.id);

  // Una escritura por grupo, y las tres en paralelo, en vez de una ida y vuelta por botón.
  // Guardar una landing de 7 botones hacía 7 viajes en serie (~230ms cada uno contra la base
  // de dev, que está en Canadá): más de un segundo y medio solo en esto, y creciendo con cada
  // botón que el cliente agregue. Los tres grupos tocan filas distintas, así que no compiten.
  //
  // El upsert no afloja el control de pertenencia que daba el .eq("landing_id") de antes:
  // toUpdate solo admite ids que están en existingIds, y esa lista se leyó filtrando por esta
  // landing. Un id de otra landing no llega hasta acá.
  const [updated, inserted, deleted] = await Promise.all([
    toUpdate.length ? database.from("actions").upsert(toUpdate, { onConflict: "id" }) : null,
    toInsert.length ? database.from("actions").insert(toInsert) : null,
    removableIds.length ? database.from("actions").delete().eq("landing_id", landingId).in("id", removableIds) : null,
  ]);
  const failed = [updated, inserted, deleted].find((result) => result?.error);
  if (failed?.error) saveFail(failed.error.message);
  revalidatePath(`/admin/landings/${landingId}/editor-v2`);
  revalidatePath(`/mi/tarjeta/${landingId}`);
  revalidatePath("/mi");
  revalidatePath("/admin");
  // La página pública guarda los datos de la landing en caché 5 minutos (app/[slug]/page.tsx),
  // así una tarjeta escaneada carga rápido. Sin esta línea, cada cambio guardado tardaba hasta
  // esos 5 minutos en verse publicado, en cualquier navegador. Publicar y renombrar ya lo hacían;
  // el editor era el único que no.
  if (landing?.slug) revalidateLandingPage(landing.slug);
  // Se guarda igual, pero si quedaron botones sin link se avisa (no se publican hasta completarlos).
  const missing = businessType === "contact" || landing?.template_name ? 0 : buttonsMissingLink(requestedButtons.map((button) => ({ type: String(button.type || ""), url: String(button.url || "") }))).length;
  const savedMessage = missing ? `Cambios guardados · ${missing === 1 ? "1 botón sigue" : `${missing} botones siguen`} sin link` : "Cambios guardados";
  redirect(`${returnTo}${separator}saved=${encodeURIComponent(savedMessage)}`);
}
