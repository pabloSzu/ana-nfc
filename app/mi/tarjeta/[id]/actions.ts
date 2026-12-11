"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidateLandingPage } from "@/lib/landing-cache";
import { publishUpdate } from "@/lib/landing-plan";
import { isPlausiblePhone } from "@/lib/landing-catalog";
import { phoneFromInput } from "@/lib/contact-card";
import { CONTACT_SIMPLE_LOOKS } from "@/lib/contact-simple-looks";
import { validPetPhotoPath } from "@/lib/pet-photo";

const CONTACT_FIELDS = [
  { type: "whatsapp", title: "WhatsApp" },
  { type: "email", title: "Email" },
  { type: "phone", title: "Teléfono" },
] as const;

export async function saveMyContact(fd: FormData): Promise<string> {
  const id = String(fd.get("id") || "");
  const back = `/mi/tarjeta/${id}`;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect(`/mi/entrar?next=${encodeURIComponent(back)}`);
  const { data: landing } = await supabase.from("landings")
    .select("id,slug,client_id,title_style,logo_url,logo_style,button_style,published").eq("id", id).eq("business_type", "contact").maybeSingle();
  if (!landing?.client_id) return "Esta tarjeta no pertenece a tu cuenta.";
  const { data: member } = await supabase.from("client_members")
    .select("client_id").eq("client_id", landing.client_id).eq("user_id", userId).maybeSingle();
  if (!member) return "Esta tarjeta no pertenece a tu cuenta.";

  const field = (key: string, max: number) => String(fd.get(key) || "").trim().slice(0, max);
  const name = field("name", 100);
  const mode = fd.get("mode");
  const editingPhoto = mode === "photo";
  const editingProfile = mode === "profile";
  const editingDesign = mode === "design";
  const completing = editingPhoto || editingProfile || editingDesign;
  if (completing && !landing.published) return "Publicá tu tarjeta antes de personalizarla.";
  const look = CONTACT_SIMPLE_LOOKS.find(item => item.id === fd.get("look"));
  if (editingDesign && !look) return "Elegí un diseño.";
  if (!completing && !name) return "Escribí tu nombre.";
  const contacts = CONTACT_FIELDS.map(({ type, title }) => {
    const raw = field(type, type === "email" ? 254 : 80);
    return { type, title, url: type === "email" ? raw : phoneFromInput(raw), raw };
  });
  for (const { type, title, url, raw } of completing ? [] : contacts) {
    if (!raw) continue;
    if (type === "email" ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url) : !isPlausiblePhone(url)) {
      return `Revisá el dato de ${title}.`;
    }
  }
  if (!completing && !contacts.some(({ url }) => url)) return "Agregá al menos un medio de contacto.";

  const photoPath = field("photo_path", 160);
  let logoUrl = editingPhoto && fd.get("remove_photo") === "true" ? "" : landing.logo_url;
  if (editingPhoto && photoPath) {
    if (!validPetPhotoPath(photoPath, String(userId), landing.id)) return "No pudimos verificar esta foto.";
    logoUrl = supabase.storage.from("landing-assets").getPublicUrl(photoPath).data.publicUrl;
  }

  const admin = createAdminClient();
  if (!completing) {
    const { data: existing, error: readError } = await admin.from("actions").select("id,type,position")
      .eq("landing_id", landing.id).eq("enabled", true).order("position");
    if (readError) return "No pudimos cargar tus contactos. Probá de nuevo.";
    let position = Math.max(-1, ...(existing || []).map(action => Number(action.position) || 0)) + 1;
    for (const { type, title, url } of contacts) {
      const current = existing?.find(action => action.type === type);
      if (!current && !url) continue;
      const { error } = current
        ? await admin.from("actions").update({ url, enabled: Boolean(url) }).eq("landing_id", landing.id).eq("id", current.id)
        : await admin.from("actions").insert({ landing_id: landing.id, type, title, url, position: position++ });
      if (error) return "No pudimos guardar todos tus contactos. Probá de nuevo.";
    }
  }
  const titleStyle = typeof landing.title_style === "object" && landing.title_style && !Array.isArray(landing.title_style)
    ? landing.title_style : {};
  const update = editingProfile ? {
    description: field("company", 100),
    title_style: { ...titleStyle, eyebrow: field("role", 60) },
  } : editingPhoto ? {
    logo_url: logoUrl,
    ...(fd.has("photo_zoom") ? {
      logo_style: {
        ...landing.logo_style,
        x: bounded(fd.get("photo_x"), 0, 100, 50),
        y: bounded(fd.get("photo_y"), 0, 100, 50),
        zoom: bounded(fd.get("photo_zoom"), 1, 2.5, 1),
      },
    } : {}),
  } : editingDesign && look ? {
    primary_color: look.accent,
    background_type: "color",
    background_color: look.background,
    button_style: {
      ...landing.button_style,
      contactSurfaceColor: look.surface,
      contactCoverColor: look.accent,
      contactSaveColor: look.accent,
    },
  } : { business_name: name, title_style: { ...titleStyle, headline: name } };
  const { data: updated, error } = await admin.from("landings").update(update)
    .eq("id", landing.id).eq("client_id", landing.client_id).eq("business_type", "contact").select("id").maybeSingle();
  if (error || !updated) return "No pudimos guardar la tarjeta. Probá de nuevo.";
  revalidatePath(back);
  revalidatePath("/mi");
  if (landing.slug) revalidateLandingPage(landing.slug);

  if (!completing && fd.get("publish") === "true") {
    fd.set("published", "true");
    await publishMyContact(fd);
  }
  const message = editingPhoto ? "Foto actualizada" : editingDesign ? "Diseño aplicado" : "Cambios guardados";
  redirect(`${back}?saved=${encodeURIComponent(message)}`);
}

function bounded(value: FormDataEntryValue | null, min: number, max: number, fallback: number) {
  const number = typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

export async function publishMyContact(fd: FormData) {
  const id = String(fd.get("id") || "");
  const back = `/mi/tarjeta/${id}`;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = String(claims?.claims?.sub || "");
  if (!userId) redirect(`/mi/entrar?next=${encodeURIComponent(back)}`);
  const { data: landing } = await supabase.from("landings").select("id,slug,client_id,business_type,business_name,published,blocked_at,plan,expires_at").eq("id", id).maybeSingle();
  if (!landing || landing.business_type !== "contact" || !landing.client_id) redirect(`${back}?error=${encodeURIComponent("Esta tarjeta no pertenece a tu cuenta.")}`);
  const { data: member } = await supabase.from("client_members").select("client_id").eq("client_id", landing.client_id).eq("user_id", userId).maybeSingle();
  if (!member) redirect(`${back}?error=${encodeURIComponent("Esta tarjeta no pertenece a tu cuenta.")}`);
  const publish = String(fd.get("published")) === "true";
  const admin = createAdminClient();
  if (publish) {
    if (landing.blocked_at) redirect(`${back}?error=${encodeURIComponent("BIONFC pausó esta tarjeta.")}`);
    if (!landing.business_name?.trim()) redirect(`${back}?error=${encodeURIComponent("Agregá tu nombre antes de publicar.")}`);
    const { data: contacts, error } = await admin.from("actions").select("url").eq("landing_id", landing.id).eq("enabled", true).in("type", ["phone", "email", "whatsapp"]);
    if (error) redirect(`${back}?error=${encodeURIComponent("No pudimos revisar los datos de contacto. Probá de nuevo.")}`);
    if (!contacts?.some((contact) => String(contact.url || "").trim())) redirect(`${back}?error=${encodeURIComponent("Agregá un teléfono, email o WhatsApp antes de publicar.")}`);
  }
  const update = admin.from("landings").update(publishUpdate(landing, publish))
    .eq("id", landing.id).eq("client_id", landing.client_id).eq("business_type", "contact");
  const { data: updated, error } = await (publish ? update.is("blocked_at", null) : update).select("id").maybeSingle();
  if (error || !updated) redirect(`${back}?error=${encodeURIComponent("No pudimos cambiar la publicación. Probá de nuevo.")}`);
  revalidatePath(back);
  revalidatePath("/mi");
  if (landing.slug) revalidateLandingPage(landing.slug);
  redirect(`${back}?saved=${encodeURIComponent(publish ? "Tarjeta publicada" : "Tarjeta despublicada")}`);
}
