// Los datos que edita el dueño de una tarjeta personal (card-editor.tsx) y guarda saveMyCard.
import { CONTACT_COVER_HEIGHT, contrastTextColor, parseCoverStyle, recommendedContactCoverPattern, resolveTextColor, type ButtonZoneStyle } from "@/lib/landing-catalog";
import { CONTACT_LOOKS } from "@/lib/contact-looks";
import { CONTACT_SIMPLE_LOOKS } from "@/lib/contact-simple-looks";

export const CARD_SOCIALS = [
  { type: "instagram", label: "Instagram", placeholder: "tuusuario" },
  { type: "linkedin", label: "LinkedIn", placeholder: "Link de tu perfil" },
  { type: "tiktok", label: "TikTok", placeholder: "tuusuario" },
  { type: "facebook", label: "Facebook", placeholder: "Link de tu página" },
] as const;
export type CardSocial = typeof CARD_SOCIALS[number]["type"];

// Las portadas (la franja de arriba de la tarjeta), con los mismos nombres que el editor avanzado.
export const CARD_COVERS = [
  { id: "reflections", label: "Reflejos" },
  { id: "solid", label: "Liso" },
  { id: "aura", label: "Degradado" },
  { id: "dots", label: "Puntos" },
  { id: "grid", label: "Cuadrícula" },
  { id: "composition", label: "Composición" },
  { id: "frame", label: "Marco" },
  { id: "cartoon", label: "Cartoon" },
] as const satisfies readonly { id: NonNullable<ButtonZoneStyle["contactCoverPattern"]>; label: string }[];

export const TEMPLATE_COLORS = "plantilla";
// Portada con una foto propia (cover_image_url) en vez de un dibujo.
export const COVER_PHOTO = "photo";

export type CardDraft = {
  name: string;
  role: string;
  company: string;
  whatsapp: string;
  email: string;
  phone: string;
  website: string;
  // Plantilla (CONTACT_LOOKS), colores encima de la plantilla (CONTACT_SIMPLE_LOOKS; vacío = los
  // de la plantilla sin tocar; TEMPLATE_COLORS = volver a los de la plantilla) y portada (CARD_COVERS).
  template: string;
  look: string;
  cover: string;
  // Encuadre de la foto de portada (como el de la foto de perfil).
  coverPlace: { x: number; y: number; zoom: number };
  socials: Record<CardSocial, string>;
};

export type CardSaveResult = { ok: true; published: boolean; photoUrl: string; coverUrl: string } | { ok: false; error: string };

type DesignLanding = {
  primary_color?: string | null; background_type?: string | null; background_color?: string | null; background_gradient_to?: string | null;
  text_color?: string | null; button_font?: string | null; button_style?: unknown; title_style?: unknown; subtitle_style?: unknown; logo_style?: unknown; cover_style?: unknown;
};
const object = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : {};

// El diseño que queda con lo elegido, sobre la tarjeta guardada. Lo usan la vista previa y el
// guardado, así lo que se ve es lo que se guarda.
//  · Plantilla nueva: lo mismo que aplica el editor avanzado (contactLookPatch en editor-v2).
//    Si es la misma de antes no se toca nada, para no pisar retoques del editor avanzado.
//  · Colores: van encima de la plantilla; nombre y textos en un color que se lea sobre el fondo.
//  · Sin nada de eso, el nombre igual necesita un color: si no, queda en el blanco por defecto.
export function cardDesign(landing: DesignLanding, card: Pick<CardDraft, "name" | "role" | "template" | "look" | "cover" | "coverPlace">) {
  const buttonStyle = object(landing.button_style);
  const title = object(landing.title_style);
  const subtitle = object(landing.subtitle_style);
  const logo = object(landing.logo_style);
  const cover = object(landing.cover_style);
  const top: Record<string, unknown> = {};

  // look "plantilla": volver a los colores de la plantilla (se reaplica entera).
  const template = CONTACT_LOOKS.find((item) => item.id === (card.template || buttonStyle.contactTheme));
  if (template && (template.id !== buttonStyle.contactTheme || card.look === TEMPLATE_COLORS)) {
    Object.assign(top, { primary_color: template.accent, background_type: "color", background_color: template.backdrop, button_font: "minimal" });
    Object.assign(buttonStyle, { contactTheme: template.id, contactLayout: template.layout, contactDensity: "balanced", contactActionStyle: template.actions, contactSurfaceColor: undefined, contactResolvedSurface: undefined, contactResolvedInk: undefined, contactCoverColor: undefined, contactCoverPattern: recommendedContactCoverPattern(template.id), contactSaveColor: undefined, contactSaveVariant: "solid" });
    Object.assign(title, { font: template.font, italic: false, size: template.size, color: template.ink, weight: template.weight, letterSpacing: 0, eyebrowFont: template.font, eyebrowItalic: false, eyebrowSize: 14, eyebrowColor: template.secondary, bgMode: "none" });
    Object.assign(subtitle, { font: "minimal", italic: false, size: 14, color: template.secondary, bgMode: "none" });
    Object.assign(logo, { shape: template.shape, initials: template.initials, backgroundMode: "auto", borderWidth: template.id === "impact" ? 4 : 0, borderColor: template.id === "impact" ? template.accent : "#ffffff", shadow: "none", size: template.avatarSize });
    Object.assign(cover, { mode: "banner", size: "medium" });
  }

  const look = CONTACT_SIMPLE_LOOKS.find((item) => item.id === card.look);
  if (look) {
    Object.assign(top, { primary_color: look.accent, background_type: "color", background_color: look.background });
    Object.assign(buttonStyle, { contactSurfaceColor: look.surface, contactCoverColor: look.accent, contactSaveColor: look.accent });
    const ink = contrastTextColor(look.surface);
    Object.assign(title, { color: ink, eyebrowColor: undefined });
    subtitle.color = ink;
  } else if (typeof title.color !== "string") {
    title.color = resolveTextColor({ ...landing, ...top });
  }

  if (card.cover === COVER_PHOTO) {
    // Siempre en franja, a color (sin velo: en estas plantillas no hay texto encima de la foto) y
    // con el encuadre elegido.
    const place = cardPlace(card.coverPlace);
    Object.assign(cover, { enabled: true, mode: "banner", overlay: 0, x: place.x, y: place.y, zoom: place.zoom });
  } else if (CARD_COVERS.some((item) => item.id === card.cover)) {
    buttonStyle.contactCoverPattern = card.cover;
    cover.enabled = false;
  }
  title.headline = card.name;
  title.eyebrow = card.role;
  return { ...top, button_style: buttonStyle, title_style: title, subtitle_style: subtitle, logo_style: logo, cover_style: cover };
}

// La plantilla que tiene la tarjeta, para arrancar el editor.
export function cardTemplateOf(buttonStyle: unknown) {
  const theme = object(buttonStyle).contactTheme;
  return CONTACT_LOOKS.some((item) => item.id === theme) ? String(theme) : "";
}

// Un encuadre válido (los mismos límites que el ajuste de la foto de perfil).
export function cardPlace(value: unknown) {
  const raw = object(value);
  const bounded = (input: unknown, min: number, max: number, fallback: number) => typeof input === "number" && Number.isFinite(input) ? Math.min(max, Math.max(min, input)) : fallback;
  return { x: bounded(raw.x, 0, 100, 50), y: bounded(raw.y, 0, 100, 50), zoom: bounded(raw.zoom, 1, 2.5, 1) };
}

// El marco para encuadrar la portada: igual de ancho y alto que la franja de la tarjeta en un
// celular (unos 356 px de ancho) y con el lienzo de 202 px donde se dibuja la foto.
export function coverFrame(coverStyle: unknown) {
  const height = CONTACT_COVER_HEIGHT[parseCoverStyle(coverStyle).size];
  return { aspect: 356 / height, canvas: 202 / height };
}
