import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { displayUsername, parseButtonZone, parseCoverStyle, parseLogoStyle, parseQuickSocials, parseTitleStyle } from "@/lib/landing-catalog";
import { CONTACT_SIMPLE_LOOKS } from "@/lib/contact-simple-looks";
import { phoneForInput } from "@/lib/pet";
import { getSiteOrigin } from "@/lib/site-url";
import CardEditor from "./card-editor";
import { CARD_SOCIALS, COVER_PHOTO, cardTemplateOf } from "./card-data";
import "@/app/admin/landings/[id]/mascota/pet-editor.css";

// El dueño edita su tarjeta personal con el mismo recorrido que la chapita (card-editor.tsx). Solo
// la ve si es miembro del cliente de la tarjeta.
export default async function OwnerContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect(`/mi/entrar?next=${encodeURIComponent(`/mi/tarjeta/${id}`)}`);
  const { data: landing } = await supabase.from("landings").select("*").eq("id", id).maybeSingle();
  if (!landing || landing.business_type !== "contact" || !landing.client_id) notFound();
  const { data: member } = await supabase.from("client_members")
    .select("client_id").eq("client_id", landing.client_id).eq("user_id", userId).maybeSingle();
  if (!member) notFound();

  const title = parseTitleStyle(landing);
  const logoStyle = parseLogoStyle(landing.logo_style);
  const zone = parseButtonZone(landing.button_style);
  const coverStyle = parseCoverStyle(landing.cover_style);

  const { data: links, error } = await createAdminClient().from("actions")
    .select("id,type,title,subtitle,message,url,icon,icon_url,icon_fit,icon_scale,background_color,background_gradient_to,text_color,icon_color,icon_background_color,use_auto_color,extra")
    .eq("landing_id", landing.id).eq("enabled", true).order("position");
  if (error) throw new Error("No se pudieron cargar los enlaces de la tarjeta.");
  const link = (type: string) => links?.find((row) => row.type === type)?.url || "";
  const socials = parseQuickSocials(zone.quickSocials);
  const social = (type: string) => { const value = socials.find((item) => item.type === type)?.url || ""; return displayUsername(type, value) || value; };
  const look = landing.background_type === "color" ? CONTACT_SIMPLE_LOOKS.find((item) =>
    item.accent === landing.primary_color && item.background === landing.background_color && item.surface === zone.contactSurfaceColor)?.id : undefined;
  const email = (claims?.claims as { email?: string } | undefined)?.email || "";

  return <CardEditor
    id={landing.id}
    slug={landing.slug}
    host={new URL(getSiteOrigin()).host}
    email={email}
    published={Boolean(landing.published)}
    blocked={Boolean(landing.blocked_at)}
    initialCard={{
      name: title.headline ?? landing.business_name ?? "",
      role: title.eyebrow || "",
      company: landing.description || "",
      whatsapp: link("whatsapp") ? phoneForInput(link("whatsapp")) : "",
      email: link("email"),
      phone: link("phone"),
      website: link("website"),
      template: cardTemplateOf(landing.button_style),
      look: look || "",
      cover: coverStyle.enabled && landing.cover_image_url ? COVER_PHOTO : zone.contactCoverPattern || "",
      coverPlace: { x: coverStyle.x, y: coverStyle.y, zoom: coverStyle.zoom },
      socials: Object.fromEntries(CARD_SOCIALS.map((item) => [item.type, social(item.type)])) as Record<typeof CARD_SOCIALS[number]["type"], string>,
    }}
    initialCoverUrl={landing.cover_image_url || ""}
    initialPhoto={{ url: landing.logo_url || "", placement: { x: logoStyle.x, y: logoStyle.y, zoom: logoStyle.zoom } }}
    photoRadius={logoStyle.shape === "round" ? "50%" : logoStyle.shape === "sharp" ? "0" : "22%"}
    previewActions={links || []}
    previewLanding={{
      slug: landing.slug, business_type: "contact", business_name: landing.business_name,
      description: landing.description, logo_url: landing.logo_url, primary_color: landing.primary_color,
      background_color: landing.background_color, background_type: landing.background_type,
      background_gradient_to: landing.background_gradient_to, background_image_url: landing.background_image_url,
      text_color: landing.text_color, text_panel: landing.text_panel, text_panel_color: landing.text_panel_color,
      font_pair: landing.font_pair, button_font: landing.button_font, button_style: landing.button_style,
      title_style: landing.title_style, subtitle_style: landing.subtitle_style, logo_style: landing.logo_style,
      background_style: landing.background_style, cover_image_url: landing.cover_image_url, cover_style: landing.cover_style,
    }}
  />;
}
