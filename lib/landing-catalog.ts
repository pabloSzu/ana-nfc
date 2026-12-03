import type { CSSProperties } from "react";
import { FONT_OPTIONS, getFontFamily, resolveTextFont } from "@/lib/fonts";
import { socialProfileLink } from "@/lib/contact-card";

export { FONT_OPTIONS, getFontFamily, resolveTextFont };

export type TemplateValue = "professional" | "hotel" | "tourism" | "restaurant" | "business";

export const GRADIENT_PRESETS = [
  { label: "Atardecer", from: "#ff9a76", to: "#6a4c93" },
  { label: "Océano", from: "#2193b0", to: "#6dd5ed" },
  { label: "Bosque", from: "#134e5e", to: "#71b280" },
  { label: "Uva", from: "#8e2de2", to: "#4a00e0" },
  { label: "Durazno", from: "#ffecd2", to: "#fcb69f" },
  { label: "Medianoche", from: "#0f2027", to: "#2c5364" },
];

export type BackgroundLike = {
  background_type?: string | null;
  background_color?: string | null;
  background_gradient_to?: string | null;
  background_image_url?: string | null;
};

export function backgroundStyle(landing: BackgroundLike): CSSProperties {
  if (landing.background_type === "image" && landing.background_image_url) {
    return { backgroundImage: `url(${landing.background_image_url})`, backgroundSize: "cover", backgroundPosition: "center" };
  }
  if (landing.background_type === "gradient" && landing.background_gradient_to) {
    return { background: `linear-gradient(135deg, ${landing.background_color || "#f7f5f0"}, ${landing.background_gradient_to})` };
  }
  return { background: landing.background_color || "#f7f5f0" };
}

function luminanceRgb(r: number, g: number, b: number): number {
  const [lr, lg, lb] = [r, g, b].map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function hexToRgb(hex: string): [number, number, number] {
  const parts = hex.replace("#", "").match(/.{1,2}/g) || ["f7", "f5", "f0"];
  const [r, g, b] = parts.map((part) => parseInt(part, 16));
  return [r, g, b];
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return luminanceRgb(r, g, b);
}

// CIE L* — perceptual lightness, 0 (black) to 100 (white). Relative luminance on its own is a
// poor stand-in for "how different do these look": the same WCAG contrast ratio is reached by a
// dim grey on a near-black page but by a punchy dark ink on a bright one, which is exactly why
// the credit looked faint on Neon Night and heavy on Glassmorfismo. L* differences are even.
function lightness(y: number): number {
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
}

// Small print (the "Hecho con BioNFC" credit) that reads the SAME on every template. A fixed
// opacity can't do that: white at 82% shouts on a black page and near-black at 62% all but
// vanishes on a bright one like Neobrutalismo's yellow-to-pink. This starts from the maximum
// contrast ink for the backdrop and blends it toward that backdrop as far as it can while the
// perceptual lightness gap still clears `targetDelta`, so it stays as discreet as it can be
// without going faint — and carries the same weight on a black page as on a hot pink one.
export function readableInk(backdrop: string, targetDelta = 52): string {
  const bg = hexToRgb(backdrop);
  const bgL = lightness(luminanceRgb(...bg));
  const base: [number, number, number] = bgL > 50 ? [0, 0, 0] : [255, 255, 255];
  const deltaAt = (blend: number) => {
    const mixed = base.map((channel, i) => channel + (bg[i] - channel) * blend) as [number, number, number];
    return Math.abs(lightness(luminanceRgb(...mixed)) - bgL);
  };
  // A mid-grey backdrop can't reach the target in either direction — full contrast is simply
  // the best available there, so don't blend at all.
  if (deltaAt(0) < targetDelta) return `rgb(${base.join(", ")})`;
  let low = 0, high = 1;
  for (let i = 0; i < 14; i++) {
    const mid = (low + high) / 2;
    if (deltaAt(mid) >= targetDelta) low = mid; else high = mid;
  }
  const ink = base.map((channel, i) => Math.round(channel + (bg[i] - channel) * low));
  return `rgb(${ink.join(", ")})`;
}

export function autoTextColor(landing: BackgroundLike): string {
  if (landing.background_type === "image") return "#ffffff";
  let lum = luminance(landing.background_color || "#f7f5f0");
  if (landing.background_type === "gradient" && landing.background_gradient_to) {
    lum = (lum + luminance(landing.background_gradient_to)) / 2;
  }
  return lum > 0.5 ? "#161b18" : "#ffffff";
}

export function resolveBackgroundTint(backgroundType?: string | null, tint?: number | null): number {
  if (backgroundType !== "image") return 0;
  const value = typeof tint === "number" && Number.isFinite(tint) ? tint : 0.08;
  return Math.min(0.85, Math.max(0, value));
}

export function resolveTextColor(landing: BackgroundLike & { text_color?: string | null }): string {
  return landing.text_color || autoTextColor(landing);
}

export function contrastTextColor(hex: string): string {
  return luminance(hex) > 0.5 ? "#161b18" : "#ffffff";
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const parts = clean.match(/.{1,2}/g) || ["0", "0", "0"];
  const [r, g, b] = parts.map((part) => parseInt(part, 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function panelBackground(textColor: string, overrideHex?: string | null): string {
  if (overrideHex) return hexToRgba(overrideHex, 0.55);
  return textColor === "#ffffff" ? "rgba(0, 0, 0, 0.38)" : "rgba(255, 255, 255, 0.78)";
}

// ---------- Global button style: one shape + fill applied to every button, ----------
// so the whole card reads as one cohesive design instead of a per-button mix.
export const BUTTON_SHAPES: { id: string; label: string }[] = [
  { id: "rounded", label: "Redondeado" },
  { id: "pill", label: "Píldora" },
  { id: "sharp", label: "Cuadrado" },
];

export const BUTTON_FILLS: { id: string; label: string }[] = [
  { id: "solid", label: "Sólido" },
  { id: "outline", label: "Contorno" },
  { id: "glass", label: "Glass" },
];

export function buttonShapeRadius(shape?: string | null): string {
  if (shape === "pill") return "var(--radius-full)";
  if (shape === "sharp") return "6px";
  return "var(--radius-md)";
}

// Only the order and which networks are offered live here. What each one ASKS FOR (username vs
// phone vs full link), its placeholder and its URL prefix all come from ACTION_DEFS below — the
// same source the regular buttons use, so Instagram doesn't take a bare username in one panel
// and demand a full URL in the other.
export const QUICK_SOCIALS = [
  { type: "instagram", label: "Instagram" },
  { type: "whatsapp", label: "WhatsApp" },
  { type: "facebook", label: "Facebook" },
  { type: "tiktok", label: "TikTok" },
  { type: "linkedin", label: "LinkedIn" },
  { type: "youtube", label: "YouTube" },
  { type: "spotify", label: "Spotify" },
  { type: "telegram", label: "Telegram" },
] as const;
export type QuickSocial = { type: typeof QUICK_SOCIALS[number]["type"]; url: string };
export function quickSocialHref(link: QuickSocial): string | null {
  const value = link.url.trim();
  // Anything with a scheme of its own that isn't http(s) — javascript:, data: — is refused
  // outright; these end up as hrefs on a public page.
  if (!value || /^(?!https?:)[a-z][a-z0-9+.-]*:/i.test(value)) return null;
  if (link.type === "whatsapp" && /^[+\d\s()-]+$/.test(value)) {
    const digits = value.replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15 ? `https://wa.me/${digits}` : null;
  }
  // Turns "tumarca" into https://instagram.com/tumarca using the same prefixes the buttons use,
  // and leaves a full URL (what these fields used to require) untouched. Facebook, LinkedIn and
  // YouTube buttons ask for a full link, so they have no prefix; a bare username here used to
  // build a host-less URL and the icon silently disappeared.
  const handlePrefix: Partial<Record<QuickSocial["type"], string>> = { facebook: "facebook.com/", linkedin: "linkedin.com/in/", youtube: "youtube.com/@" };
  const prefix = handlePrefix[link.type];
  const built = prefix && !/[./]/.test(value) ? `https://${prefix}${value.replace(/^@/, "")}` : buildActionLink(link.type, value);
  if (!built) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(built) ? built : `https://${built}`);
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.') || url.username || url.password || /\s/.test(value)) return null;
    return url.href;
  } catch { return null; }
}
export function parseQuickSocials(raw: unknown): QuickSocial[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.filter((item): item is QuickSocial => {
    if (!item || typeof item !== 'object' || typeof item.url !== 'string' || !QUICK_SOCIALS.some(option => option.type === item.type) || seen.has(item.type)) return false;
    seen.add(item.type); return true;
  }).slice(0, QUICK_SOCIALS.length).map(item => ({type: item.type, url: item.url.slice(0, 2048)}));
}

export type DistributionStyle = {
  top: number; logoGap: number; buttonsGap: number; socialsGap: number;
  // Undefined preserves the legacy geometry for existing pages. Once spacing is edited, the
  // editor stores the currently rendered cover height so later spacing changes cannot reframe it.
  coverHeight?: number;
  separator: boolean; separatorStyle: "solid" | "dotted" | "double" | "fade" | "diamond" | "sparkle" | "circle" | "heart" | "leaf" | "star" | "flower" | "trio" | "bolt" | "sun" | "logo";
  separatorColor: string; separatorWidth: number; separatorWeight: number; separatorSpace: number;
};
export function parseDistribution(raw: unknown, layout = "center"): DistributionStyle {
  const p = raw && typeof raw === "object" ? raw as Partial<DistributionStyle> : {};
  const n = (v: unknown, low: number, high: number, fallback: number) => typeof v === "number" && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : fallback;
  return { top: n(p.top, 48, 320, 64), logoGap: n(p.logoGap, 0, 64, layout === "compact" ? 14 : 18), buttonsGap: n(p.buttonsGap, 0, 100, 10), socialsGap: n(p.socialsGap, 0, 64, 12),
    coverHeight: typeof p.coverHeight === "number" && Number.isFinite(p.coverHeight) ? Math.min(900, Math.max(120, p.coverHeight)) : undefined,
    separator: typeof p.separator === "boolean" ? p.separator : layout === "poster",
    separatorStyle: p.separatorStyle && ["solid", "dotted", "double", "fade", "diamond", "sparkle", "circle", "heart", "leaf", "star", "flower", "trio", "bolt", "sun", "logo"].includes(p.separatorStyle) ? p.separatorStyle : "solid",
    separatorColor: typeof p.separatorColor === "string" && /^#[0-9a-f]{6}$/i.test(p.separatorColor) ? p.separatorColor : "#b2a18a",
    separatorWidth: n(p.separatorWidth, 15, 100, 100), separatorWeight: n(p.separatorWeight, 1, 5, 1), separatorSpace: n(p.separatorSpace, 0, 48, 12) };
}

export type ContactCoverPattern = "original" | "reflections" | "solid" | "aura" | "cartoon" | "dots" | "grid" | "composition" | "frame";

export type ButtonZoneStyle = {
  distribution?: DistributionStyle;
  // Contact pages share their data and editor, but can present it as a compact card or a document.
  contactLayout?: "card" | "document";
  contactTheme?: "classic" | "paper" | "linen" | "noir" | "photo" | "essential" | "editorial" | "professional" | "studio" | "monogram" | "impact";
  contactSurfaceColor?: string;
  // Frozen legacy defaults used after the name color is edited. These prevent that text control
  // from also changing the card surface and secondary copy on older contact designs.
  contactResolvedSurface?: string;
  contactResolvedInk?: string;
  contactCoverColor?: string;
  contactCoverPattern?: ContactCoverPattern;
  contactDensity?: "compact" | "balanced" | "airy";
  // Absent means the contact template decides: visual card uses shortcuts, document uses details.
  contactActionStyle?: "shortcuts" | "details";
  contactSectionTitle?: string;
  contactSectionTitleVisible?: boolean;
  contactBio?: string;
  contactSecondPhone?: string;
  contactAddress?: string;
  contactSaveVariant?: "solid" | "outline" | "subtle";
  contactSaveColor?: string;
  contactSaveLabel?: string;
  contactSaveIcon?: "download" | "card" | "add";
  // Stored with presentation settings; absent on older pages means visible.
  showBranding?: boolean;
  quickSocials?: QuickSocial[];
  // Whether the quick-socials row shows each icon inside a filled circle (the default) or as a
  // plain icon with no background — absent on older pages means filled, matching how it always
  // looked before this became a toggle.
  quickSocialsFilled?: boolean;
  // Frosted card around logo/title/description. Absent on older pages means "whatever the
  // layout implies" — the card used to exist only as the "profile-card" layout — see headerCardOn.
  headerCard?: boolean;
  preset: string;
  layout: "center" | "editorial" | "profile-card" | "compact" | "poster";
  // Which general template (if any) the whole design was last built from — separate from
  // `preset`, which tracks the button look specifically. They diverge once someone picks a
  // different template just for the buttons ("elegir plantilla de botones").
  templateId: string;
  gap: number; height: number; radius: number; width: number;
  shadow: "none" | "soft" | "strong"; finish: "solid" | "glass" | "outline";
  collection: "soft" | "brand" | "brandmark" | "brandpanel" | "glass" | "glow" | "luxury" | "minimal" | "split" | "bento" | "pastel" | "metallic" | "retro" | "editorial" | "candy" | "ocean" | "brutal" | "corporate" | "gummy" | "aura";
  colorMode: "auto" | "one"; oneColor: string; textSize: number; iconSize: number;
  // Optional so existing landings keep their previous typography until explicitly edited.
  fontWeight?: number; letterSpacing?: number; titleLines?: 1 | 2; textColor?: string;
  iconAppearance: "brand" | "minimal";
  contentAlign: "center" | "left";
  contentAlignMode: "auto" | "manual";
  // Same "auto until you touch it, then it sticks" pattern as contentAlignMode: once someone
  // explicitly picks "Un color para todos" / "Cada red con su color" (and, in one-color mode,
  // a specific color), that choice should survive picking a different template or button-look
  // preset — those used to overwrite colorMode/oneColor unconditionally every time.
  colorModeManual: boolean;
};

export const DEFAULT_BUTTON_ZONE: ButtonZoneStyle = {
  showBranding: true,
  preset: "essential",
  layout: "center",
  templateId: "custom",
  gap: 9, height: 52, radius: 16, width: 100,
  shadow: "soft", finish: "solid", collection: "soft", colorMode: "auto", oneColor: "#6d5cff",
  textSize: 14, iconSize: 29, iconAppearance: "minimal", contentAlign: "center", contentAlignMode: "auto",
  colorModeManual: false,
};

export function recommendedContactCoverPattern(theme: ButtonZoneStyle["contactTheme"]): ContactCoverPattern {
  switch (theme) {
    case "essential": return "reflections";
    case "editorial": return "grid";
    case "professional": return "cartoon";
    case "studio": return "composition";
    case "monogram": return "frame";
    case "impact": return "dots";
    default: return "original"; // Older contact themes retain their existing cover.
  }
}

export function parseButtonZone(raw: unknown): ButtonZoneStyle {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_BUTTON_ZONE };
  const parsed = raw as Partial<ButtonZoneStyle>;
  const merged = { ...DEFAULT_BUTTON_ZONE, ...parsed };
  const clamp = (value: unknown, min: number, max: number, fallback: number) => typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  const collections: ButtonZoneStyle["collection"][] = ["soft","brand","brandmark","brandpanel","glass","glow","luxury","minimal","split","bento","pastel","metallic","retro","editorial","candy","ocean","brutal","corporate","gummy","aura"];
  const colorModes: ButtonZoneStyle["colorMode"][] = ["auto","one"];
  const finishes: ButtonZoneStyle["finish"][] = ["solid","glass","outline"];
  const shadows: ButtonZoneStyle["shadow"][] = ["none","soft","strong"];
  const layouts: ButtonZoneStyle["layout"][] = ["center","editorial","profile-card","compact","poster"];
  const contentAligns: ButtonZoneStyle["contentAlign"][] = ["center","left"];
  const contactTheme = (["paper", "linen", "noir", "photo", "essential", "editorial", "professional", "studio", "monogram", "impact"].includes(String(parsed.contactTheme)) ? parsed.contactTheme : "classic") as ButtonZoneStyle["contactTheme"];
  const contactCoverPattern = (["reflections", "solid", "aura", "cartoon", "dots", "grid", "composition", "frame"] as const).find((pattern) => pattern === parsed.contactCoverPattern) || recommendedContactCoverPattern(contactTheme);
  return {
    ...merged,
    contactLayout: parsed.contactLayout === "document" ? "document" : "card",
    contactTheme,
    contactSurfaceColor: typeof parsed.contactSurfaceColor === "string" && /^#[0-9a-f]{6}$/i.test(parsed.contactSurfaceColor) ? parsed.contactSurfaceColor : undefined,
    contactResolvedSurface: typeof parsed.contactResolvedSurface === "string" && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(parsed.contactResolvedSurface) ? parsed.contactResolvedSurface : undefined,
    contactResolvedInk: typeof parsed.contactResolvedInk === "string" && /^#[0-9a-f]{6}$/i.test(parsed.contactResolvedInk) ? parsed.contactResolvedInk : undefined,
    contactCoverColor: typeof parsed.contactCoverColor === "string" && /^#[0-9a-f]{6}$/i.test(parsed.contactCoverColor) ? parsed.contactCoverColor : undefined,
    contactCoverPattern,
    contactDensity: parsed.contactDensity === "compact" || parsed.contactDensity === "airy" ? parsed.contactDensity : "balanced",
    contactActionStyle: parsed.contactActionStyle === "shortcuts" || parsed.contactActionStyle === "details" ? parsed.contactActionStyle : undefined,
    contactSectionTitle: typeof parsed.contactSectionTitle === "string" ? parsed.contactSectionTitle.trim().slice(0, 50) : "",
    contactSectionTitleVisible: parsed.contactSectionTitleVisible !== false,
    contactBio: typeof parsed.contactBio === "string" ? parsed.contactBio.trim().slice(0, 360) : "",
    contactSecondPhone: typeof parsed.contactSecondPhone === "string" ? parsed.contactSecondPhone.trim().slice(0, 50) : "",
    contactAddress: typeof parsed.contactAddress === "string" ? parsed.contactAddress.trim().slice(0, 200) : "",
    contactSaveVariant: parsed.contactSaveVariant === "outline" || parsed.contactSaveVariant === "subtle" ? parsed.contactSaveVariant : "solid",
    contactSaveColor: typeof parsed.contactSaveColor === "string" && /^#[0-9a-f]{6}$/i.test(parsed.contactSaveColor) ? parsed.contactSaveColor : undefined,
    contactSaveLabel: typeof parsed.contactSaveLabel === "string" ? parsed.contactSaveLabel.trim().slice(0, 36) : "",
    contactSaveIcon: parsed.contactSaveIcon === "card" || parsed.contactSaveIcon === "download" ? parsed.contactSaveIcon : "add",
    showBranding: parsed.showBranding !== false,
    quickSocials: parseQuickSocials(parsed.quickSocials),
    quickSocialsFilled: parsed.quickSocialsFilled !== false,
    preset: typeof parsed.preset === "string" ? parsed.preset : "custom",
    layout: layouts.includes(merged.layout) ? merged.layout : "center",
    templateId: typeof parsed.templateId === "string" ? parsed.templateId : "custom",
    gap: clamp(parsed.gap, 4, 20, DEFAULT_BUTTON_ZONE.gap),
    height: clamp(parsed.height, 40, 72, DEFAULT_BUTTON_ZONE.height),
    radius: clamp(parsed.radius, 0, 36, DEFAULT_BUTTON_ZONE.radius),
    width: clamp(parsed.width, 72, 100, DEFAULT_BUTTON_ZONE.width),
    textSize: clamp(parsed.textSize, 12, 18, DEFAULT_BUTTON_ZONE.textSize),
    iconSize: clamp(parsed.iconSize, 22, 38, DEFAULT_BUTTON_ZONE.iconSize),
    fontWeight: typeof parsed.fontWeight === "number" && Number.isFinite(parsed.fontWeight) ? clamp(parsed.fontWeight, 400, 900, 700) : undefined,
    letterSpacing: typeof parsed.letterSpacing === "number" && Number.isFinite(parsed.letterSpacing) ? clamp(parsed.letterSpacing, -.03, .08, 0) : undefined,
    titleLines: parsed.titleLines === 2 ? 2 : parsed.titleLines === 1 ? 1 : undefined,
    textColor: typeof parsed.textColor === "string" && /^#[0-9a-f]{6}$/i.test(parsed.textColor) ? parsed.textColor : undefined,
    collection: collections.includes(merged.collection) ? merged.collection : "soft",
    colorMode: colorModes.includes(merged.colorMode) ? merged.colorMode : "auto",
    finish: finishes.includes(merged.finish) ? merged.finish : "solid",
    shadow: shadows.includes(merged.shadow) ? merged.shadow : "soft",
    iconAppearance: parsed.iconAppearance === "brand" || parsed.iconAppearance === "minimal"
      ? parsed.iconAppearance
      : merged.collection === "brandmark" || merged.collection === "brandpanel" ? "brand" : "minimal",
    contentAlign: contentAligns.includes(merged.contentAlign) ? merged.contentAlign : "center",
    contentAlignMode: parsed.contentAlignMode === "auto" || parsed.contentAlignMode === "manual"
      ? parsed.contentAlignMode
      : contentAligns.includes(parsed.contentAlign as ButtonZoneStyle["contentAlign"]) ? "manual" : "auto",
    colorModeManual: parsed.colorModeManual === true,
    headerCard: typeof parsed.headerCard === "boolean" ? parsed.headerCard : undefined,
  };
}

// The header card is its own setting now, independent of the layout, so picking "Tarjeta" on a
// poster template (Elegante, Brand Stage) keeps its uppercase title and framed logo.
export function headerCardOn(zone: ButtonZoneStyle): boolean {
  return zone.headerCard ?? zone.layout === "profile-card";
}

// ---------- Per-element text/logo/background styling — matches the "linkme" ----------
// reference design exactly: each element has its own font/weight/size/color/background,
// not just the app's older shared font_pair + text_color + one text_panel toggle.
// The eyebrow shares the title font by default. Contact cards can opt into a separate font,
// while older landing designs keep their previous appearance.
export type TitleStyle = { headline?: string; presetId?: string; letterSpacing?: number; lineHeight?: number; maxWidth?: number; transform?: "none" | "uppercase"; effect?: "none" | "shadow" | "outline" | "gradient"; effectColor?: string; eyebrow?: string; eyebrowFont?: string; eyebrowItalic?: boolean; eyebrowLetterSpacing?: number; eyebrowTransform?: "none" | "uppercase"; eyebrowSize: number; eyebrowWeight: number; eyebrowColor?: string; font: string; italic?: boolean; weight: number; size: number; color: string; bgMode: "none" | "solid"; bg: string; align: "left" | "center" | "right" };
export type SubtitleStyle = { letterSpacing?: number; lineHeight?: number; maxWidth?: number; align?: "left" | "center" | "right"; font: string; italic?: boolean; weight: number; size: number; color: string; bgMode: "none" | "solid"; bg: string };
export type LogoStyle = {
  treatment: "template" | "clean" | "badge" | "card" | "highlight" | "brutal" | "custom";
  shape: "round" | "square" | "sharp";
  // Multiplies the shadow's own offset/blur (soft, glow, hard all scale off this) — 1 = the
  // original fixed size every shadow used to render at.
  shadowSize: number;
  size: number;
  zoom: number;
  x: number;
  y: number;
  backgroundMode: "auto" | "custom";
  fallback: string;
  borderWidth: number;
  borderColor: string;
  // Independent from borderColor — real "sticker" designs often pair a light/accent border with
  // a plain dark cast shadow (or vice versa), not always the same color for both. Only read for
  // "glow"/"hard" (see logoFrameStyle); "soft" stays neutral on purpose regardless of this.
  shadowColor: string;
  // "hard" is the brutalist/neobrutalist treatment: a solid unblurred offset shadow, matching
  // the same collection="brutal"/"retro" look the button zone already uses for those templates
  // (lib/design-presets.ts) — previously the logo used a soft, blurred shadow on those templates
  // even though the buttons right below it had crisp offset shadows, a visible mismatch.
  shadow: "none" | "soft" | "glow" | "hard";
  // Only matters while there's no logo image — how many letters of the business name to show,
  // and at what size. The size is never a manual control: it's always computed from the
  // avatar's own size (see logoLetterSize), so a big avatar doesn't end up with a tiny,
  // lost-looking initial the way a fixed font-size would.
  initials: "one" | "two";
};
// pattern: opacidad del logo repetido sobre un fondo de color o degradé (0 = apagado).
export type BackgroundPosition = { zoom: number; x: number; y: number; tint: number; lighten: number; blur: number; tintColor?: string; pattern: number; patternSize: number };

// eyebrowSize/eyebrowWeight repeat what the stylesheet used to hardcode (10px / 600), so a
// landing saved before these existed renders exactly as it did.
const DEFAULT_TITLE_STYLE: TitleStyle = { eyebrowSize: 10, eyebrowWeight: 600, font: FONT_OPTIONS[0].id, weight: 900, size: 28, color: "#ffffff", bgMode: "none", bg: "#111111", align: "center" };
const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = { font: FONT_OPTIONS[0].id, weight: 500, size: 14, color: "#ffffff", bgMode: "none", bg: "#111111" };
const DEFAULT_LOGO_STYLE: LogoStyle = { treatment: "template", shape: "round", size: 124, zoom: 1, x: 50, y: 50, backgroundMode: "auto", fallback: "#f5eddf", borderWidth: 0, borderColor: "#ffffff", shadowColor: "#0a0a0a", shadow: "soft", shadowSize: 1, initials: "one" };
const DEFAULT_BG_POSITION: BackgroundPosition = { zoom: 1, x: 50, y: 50, tint: 0.08, lighten: 0, blur: 0, pattern: 0, patternSize: 72 };

function hasKeys(raw: unknown): raw is Record<string, unknown> {
  return Boolean(raw && typeof raw === "object" && Object.keys(raw as object).length > 0);
}

function parseLetterSpacing(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(.3, Math.max(-.05, value)) : undefined;
}
export function parseTitleStyle(landing: BackgroundLike & { text_color?: string | null; font_pair?: string | null; title_style?: unknown }): TitleStyle {
  const value = hasKeys(landing.title_style)
    ? { ...DEFAULT_TITLE_STYLE, ...(landing.title_style as Partial<TitleStyle>) }
    : { ...DEFAULT_TITLE_STYLE, color: landing.text_color || autoTextColor(landing), font: landing.font_pair || "modern" };
  return { ...value, headline: typeof value.headline === "string" ? value.headline.trim().slice(0, 100) : undefined, presetId: typeof value.presetId === "string" ? value.presetId : undefined, letterSpacing: parseLetterSpacing(value.letterSpacing), lineHeight: typeof value.lineHeight === "number" ? Math.min(1.5, Math.max(.85, value.lineHeight)) : undefined, maxWidth: typeof value.maxWidth === "number" ? Math.min(430, Math.max(180, value.maxWidth)) : undefined, transform: value.transform === "uppercase" || value.transform === "none" ? value.transform : undefined, effect: ["shadow","outline","gradient"].includes(String(value.effect)) ? value.effect : "none", effectColor: /^#[0-9a-f]{6}$/i.test(String(value.effectColor)) ? value.effectColor : undefined, eyebrow: typeof value.eyebrow === "string" ? value.eyebrow.trim().slice(0, 60) : "", eyebrowFont: typeof value.eyebrowFont === "string" ? value.eyebrowFont : undefined, eyebrowItalic: value.eyebrowItalic === true, eyebrowLetterSpacing: parseLetterSpacing(value.eyebrowLetterSpacing), eyebrowTransform: value.eyebrowTransform === "none" || value.eyebrowTransform === "uppercase" ? value.eyebrowTransform : undefined, eyebrowSize: Math.min(20, Math.max(8, Number(value.eyebrowSize) || 10)), eyebrowWeight: [400,500,600,700,800,900].includes(Number(value.eyebrowWeight)) ? Number(value.eyebrowWeight) : 600, eyebrowColor: /^#[0-9a-f]{6}$/i.test(String(value.eyebrowColor)) ? value.eyebrowColor : undefined, italic: value.italic === true, size: Math.min(48, Math.max(18, Number(value.size) || 28)), weight: [400,500,600,700,800,900].includes(Number(value.weight)) ? Number(value.weight) : 900, align: ["left","center","right"].includes(value.align) ? value.align : "center", bgMode: value.bgMode === "solid" ? "solid" : "none" };
}
export function parseSubtitleStyle(landing: BackgroundLike & { text_color?: string | null; font_pair?: string | null; subtitle_style?: unknown }): SubtitleStyle {
  const value = hasKeys(landing.subtitle_style)
    ? { ...DEFAULT_SUBTITLE_STYLE, ...(landing.subtitle_style as Partial<SubtitleStyle>) }
    : { ...DEFAULT_SUBTITLE_STYLE, color: landing.text_color || autoTextColor(landing), font: landing.font_pair || "modern" };
  return { ...value, letterSpacing: parseLetterSpacing(value.letterSpacing), lineHeight: typeof value.lineHeight === "number" ? Math.min(2, Math.max(1, value.lineHeight)) : undefined, maxWidth: typeof value.maxWidth === "number" ? Math.min(430, Math.max(180, value.maxWidth)) : undefined, align: ["left","center","right"].includes(String(value.align)) ? value.align : undefined, italic: value.italic === true, size: Math.min(26, Math.max(10, Number(value.size) || 14)), weight: [400,500,600,700,800,900].includes(Number(value.weight)) ? Number(value.weight) : 500, bgMode: value.bgMode === "solid" ? "solid" : "none" };
}
export function parseLogoStyle(raw: unknown): LogoStyle {
  const value = hasKeys(raw) ? { ...DEFAULT_LOGO_STYLE, ...(raw as Partial<LogoStyle>) } : { ...DEFAULT_LOGO_STYLE };
  const finite = (candidate: unknown, fallback: number) => Number.isFinite(Number(candidate)) ? Number(candidate) : fallback;
  const treatments: LogoStyle["treatment"][] = ["template","clean","badge","card","highlight","brutal","custom"];
  const shadows: LogoStyle["shadow"][] = ["none","soft","glow","hard"];
  const shapes: LogoStyle["shape"][] = ["round","square","sharp"];
  const initialsModes: LogoStyle["initials"][] = ["one","two"];
  return { ...value, treatment: treatments.includes(value.treatment) ? value.treatment : "template", shape: shapes.includes(value.shape) ? value.shape : "round", backgroundMode: value.backgroundMode === "custom" ? "custom" : "auto", fallback: /^#[0-9a-f]{6}$/i.test(value.fallback) ? value.fallback : DEFAULT_LOGO_STYLE.fallback, borderWidth: (() => { const w = Math.min(10, Math.max(0, finite(value.borderWidth, 0))); return w === 1 ? 2 : w; })(), borderColor: /^#[0-9a-f]{6}$/i.test(value.borderColor) ? value.borderColor : "#ffffff", // Landings saved before shadowColor existed have no value for it, and back then glow/hard
    // shadows were drawn in borderColor — so falling back to borderColor (not to the default
    // black) keeps every already-published page rendering exactly as it did.
    shadowColor: /^#[0-9a-f]{6}$/i.test(value.shadowColor) ? value.shadowColor : (/^#[0-9a-f]{6}$/i.test(value.borderColor) ? value.borderColor : DEFAULT_LOGO_STYLE.shadowColor), shadow: shadows.includes(value.shadow) ? value.shadow : "soft", shadowSize: Math.min(2, Math.max(.5, finite(value.shadowSize, 1))), initials: initialsModes.includes(value.initials) ? value.initials : "one", size: Math.min(190, Math.max(72, finite(value.size, 124))), zoom: Math.min(2.5, Math.max(.5, finite(value.zoom, 1))), x: Math.min(100, Math.max(0, finite(value.x, 50))), y: Math.min(100, Math.max(0, finite(value.y, 50))) };
}

// Derives the fallback initial(s) shown when there's no logo image yet. "two" tries one
// letter per word (e.g. "Café Sol" -> "CS") since that carries more identity than a single
// letter would for a multi-word name; a one-word name just takes its first two letters instead.
export function logoInitials(businessName: string, mode: LogoStyle["initials"]): string {
  const trimmed = (businessName || "").trim();
  if (!trimmed) return "?";
  if (mode === "one") return trimmed.slice(0, 1).toUpperCase();
  const words = trimmed.split(/\s+/).filter(Boolean);
  return (words.length >= 2 ? words[0][0] + words[1][0] : trimmed.slice(0, 2)).toUpperCase();
}

// Scaled from the avatar's own size instead of being its own manual control — otherwise a
// fixed font-size looks lost inside a large avatar and cramped inside a small one.
export function logoLetterSize(avatarSize: number, mode: LogoStyle["initials"]): number {
  return Math.round(avatarSize * (mode === "two" ? 0.3 : 0.36));
}

export function logoBackgroundColor(style: LogoStyle, primary: string): string {
  return style.backgroundMode === "custom" ? style.fallback : primary;
}

// One rule, always: the circle's background is either "Automático" (the landing's primary
// color) or a custom color the person picked — never a hidden extra case depending on the
// logo's shape/border treatment. That used to make the circle silently go fully transparent
// for one specific treatment, which was surprising and impossible to predict from the UI.
export function logoFrameStyle(style: LogoStyle, primary: string): CSSProperties {
  const background = logoBackgroundColor(style, primary);
  const s = style.shadowSize ?? 1;
  // Stronger ring + wider, more opaque blur than before — at typical logo sizes (72–190px) the
  // original numbers read as barely different from "Suave" instead of an actual neon-style halo.
  const shadow = style.shadow === "glow"
    ? `0 0 0 ${(4 * s).toFixed(1)}px ${hexToRgba(style.shadowColor, .35)}, 0 0 ${(40 * s).toFixed(1)}px ${hexToRgba(style.shadowColor, .8)}`
    // Deliberately NOT tied to a color, unlike glow/hard below — a soft shadow reads as
    // realistic depth precisely because it stays neutral; a shadow tinted to match a light
    // border color (e.g. white) would nearly vanish on the light backgrounds most templates use.
    : style.shadow === "soft" ? `0 ${(10 * s).toFixed(1)}px ${(28 * s).toFixed(1)}px rgba(18,20,30,.18)`
    // Solid, unblurred, offset — the brutalist/neobrutalist "sticker" shadow, same recipe the
    // button zone uses for those templates (collection: "brutal"/"retro" in design-presets.ts).
    : style.shadow === "hard" ? `${(6 * s).toFixed(1)}px ${(6 * s).toFixed(1)}px 0 ${style.shadowColor}` : "none";
  return {
    background,
    color: contrastTextColor(background),
    // A real `border` eats into the box under box-sizing: border-box, shrinking the content
    // area the logo image sits in — so changing the border width would visibly shrink/grow the
    // photo and leave a gap of the frame's own background color around it. `outline` avoids
    // that sizing bug but doesn't reliably follow a circular border-radius across browsers —
    // it rendered as a rough, dotted/stepped ring instead of a smooth circle. A box-shadow
    // ring (spread, no blur) gets the best of both: it never affects layout/sizing, and browsers
    // always rasterize it following the element's actual rounded shape, so it stays smooth.
    boxShadow: [style.borderWidth ? `0 0 0 ${style.borderWidth}px ${style.borderColor}` : null, shadow !== "none" ? shadow : null].filter(Boolean).join(", ") || "none",
  };
}

export function logoBorderRadius(shape: LogoStyle["shape"], size: number): string | number {
  if (shape === "round") return "50%";
  if (shape === "sharp") return 0;
  return Math.max(12, Math.round(size * 0.22));
}

// Decorative header layer: independent of the page background and content layout.
// mode: "fade" is the photo behind the whole header, dissolving toward the buttons; "banner" is a
// hard-edged photo across the top that ends halfway down the logo.
export type CoverStyle = { enabled: boolean; mode: "fade" | "banner"; size: "small" | "medium" | "large"; zoom: number; x: number; y: number; fade: number; overlay: number; overlayColor?: string; stableSizing?: boolean };
const DEFAULT_COVER_STYLE: CoverStyle = { enabled: false, mode: "fade", size: "medium", zoom: 1, x: 50, y: 50, fade: 55, overlay: .15 };

// How much extra height (px, on top of the logo+text reserve computed in landing-renderer.tsx)
// each size adds — "large" is tuned to comfortably reach past a second button.
export const COVER_SIZE_EXTRA: Record<CoverStyle["size"], number> = { small: -40, medium: 0, large: 110 };
export const CONTACT_COVER_HEIGHT: Record<CoverStyle["size"], number> = { small: 112, medium: 154, large: 202 };

export function parseCoverStyle(raw: unknown): CoverStyle {
  const parsed = hasKeys(raw) ? raw as Partial<CoverStyle> : {};
  const clamp = (value: unknown, min: number, max: number, fallback: number) => typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  const sizes: CoverStyle["size"][] = ["small", "medium", "large"];
  return {
    enabled: parsed.enabled === true,
    mode: parsed.mode === "banner" ? "banner" : "fade",
    size: sizes.includes(parsed.size as CoverStyle["size"]) ? (parsed.size as CoverStyle["size"]) : DEFAULT_COVER_STYLE.size,
    zoom: clamp(parsed.zoom, 1, 2.5, DEFAULT_COVER_STYLE.zoom),
    x: clamp(parsed.x, 0, 100, DEFAULT_COVER_STYLE.x),
    y: clamp(parsed.y, 0, 100, DEFAULT_COVER_STYLE.y),
    // How much of the photo's own height (from the bottom) the fade-to-background covers —
    // 0 = crisp hard edge, 100 = fades starting right from the top.
    fade: clamp(parsed.fade, 10, 90, DEFAULT_COVER_STYLE.fade),
    overlay: clamp(parsed.overlay, 0, .85, DEFAULT_COVER_STYLE.overlay),
    // Older pages keep their original derived tone. Editing the title color freezes that tone
    // here first, so the photo treatment no longer changes together with the text.
    overlayColor: typeof parsed.overlayColor === "string" && /^#[0-9a-f]{6}$/i.test(parsed.overlayColor) ? parsed.overlayColor : undefined,
    // New landing covers use one stable large image canvas. Size then changes only the visible
    // window, rather than asking background-size: cover to calculate a different scale each time.
    stableSizing: parsed.stableSizing === true,
  };
}

export function parseBackgroundPosition(raw: unknown): BackgroundPosition {
  const parsed = hasKeys(raw) ? raw as Partial<BackgroundPosition> : {};
  const clamp = (value: unknown, min: number, max: number, fallback: number) => typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  return { zoom: clamp(parsed.zoom, 1, 2.5, 1), x: clamp(parsed.x, 0, 100, 50), y: clamp(parsed.y, 0, 100, 50), tint: clamp(parsed.tint, 0, .85, .08), lighten: clamp(parsed.lighten, 0, .85, 0), blur: clamp(parsed.blur, 0, 14, 0), tintColor: typeof parsed.tintColor === "string" && /^#[0-9a-f]{6}$/i.test(parsed.tintColor) ? parsed.tintColor : undefined, pattern: clamp(parsed.pattern, 0, .5, 0), patternSize: clamp(parsed.patternSize, 40, 160, 72) };
}

export function buttonZoneShadow(shadow: ButtonZoneStyle["shadow"]): string {
  if (shadow === "none") return "none";
  if (shadow === "strong") return "0 12px 24px rgba(0,0,0,.20)";
  return "0 8px 18px rgba(0,0,0,.13)";
}

export function buttonFillStyle(fill: string | null | undefined, bg: string, text: string): CSSProperties {
  if (fill === "outline") return { background: "transparent", border: `2px solid ${bg}`, color: bg };
  if (fill === "glass") return { background: hexToRgba(bg, 0.22), border: "1px solid rgba(255, 255, 255, 0.35)", color: text, backdropFilter: "blur(10px)" };
  return { background: bg, color: text, border: "none" };
}

export function normalizeUrl(value: string): string {
  const trimmed = (value || "").trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function isPlausiblePhone(value: string): boolean {
  return (value || "").replace(/\D/g, "").length >= 8;
}

// Spotify has two official greens: #1DB954 (the darker logo/print green) and #1ED760 (the
// bright green Spotify itself uses in buttons and UI). This used the darker one while
// BRAND_ICON (in design-presets.ts) already used the brighter one for the icon badge —
// two different greens on the same button. Standardizing on the bright #1ED760 here matches
// what people actually recognize as "Spotify" on a button-sized surface.
// Instagram has no single official color (its mark is a purple→pink→orange gradient); #E4405F
// is technically one of the 4 flat colors in Instagram's own brand palette, but reads as a
// generic pink rather than "Instagram" at a glance. #E1306C — also from that same official
// palette — sits closer to the gradient's recognizable magenta-pink midpoint.
export const AUTO_COLORS: Record<string, string> = {
  whatsapp: "#25d366", instagram: "#e1306c", tiktok: "#111111", facebook: "#1877f2", linkedin: "#0a66c2", maps: "#ea4335",
  youtube: "#ff0033", spotify: "#1ed760", mercadopago: "#009ee3", telegram: "#229ed9", email: "#334155",
  phone: "#475569", calendar: "#e05252", review: "#4285f4", website: "#1f2937", cv: "#5754ae", url: "#1f2937",
};

export const templates: { value: TemplateValue; label: string; description: string }[] = [
  { value: "professional", label: "Profesional", description: "Diseño neutro para cualquier rubro." },
  { value: "hotel", label: "Hotelería", description: "Pensada para hoteles, cabañas y alojamientos." },
  { value: "tourism", label: "Turismo", description: "Excursiones, agencias y actividades." },
  { value: "restaurant", label: "Gastronomía", description: "Restaurantes, bares y cafeterías." },
  { value: "business", label: "Negocio", description: "Comercios y servicios profesionales." },
];

export const businessProfiles: {
  value: string;
  label: string;
  description: string;
  icon: string;
  templates: TemplateValue[];
}[] = [
  { value: "custom", label: "Personalizado", description: "Armá tu landing desde cero.", icon: "✨", templates: ["professional", "hotel", "tourism", "restaurant", "business"] },
  { value: "contact", label: "Tarjeta personal", description: "Compartí tus datos y permití guardar tu contacto.", icon: "👤", templates: ["professional", "business"] },
  { value: "pet", label: "Chapita de mascota", description: "Si se pierde, quien la encuentra avisa a la familia.", icon: "🐾", templates: ["professional"] },
  { value: "hotel", label: "Hotelería", description: "Hoteles, cabañas y alojamientos.", icon: "🏨", templates: ["hotel", "professional"] },
  { value: "tourism", label: "Turismo", description: "Agencias y excursiones.", icon: "🧭", templates: ["tourism", "professional"] },
  { value: "restaurant", label: "Gastronomía", description: "Restaurantes, bares y cafeterías.", icon: "🍽️", templates: ["restaurant", "professional"] },
  { value: "business", label: "Negocio", description: "Comercios y servicios profesionales.", icon: "💼", templates: ["business", "professional"] },
];

export function getBusinessProfile(value: string) {
  return businessProfiles.find((profile) => profile.value === value) || businessProfiles[0];
}

type ActionType = "whatsapp" | "instagram" | "tiktok" | "facebook" | "linkedin" | "website" | "email" | "phone" | "maps" | "review" | "youtube" | "spotify" | "mercadopago" | "calendar" | "telegram" | "cv" | "promo" | "info" | "url";

type ActionDef = {
  type: ActionType;
  label: string;
  icon: string;
  input: "phone" | "email" | "text" | "url" | "username";
  placeholder: string;
  message: boolean;
  prefix?: string;
};

const ACTION_ORDER: ActionType[] = ["whatsapp", "instagram", "tiktok", "facebook", "linkedin", "website", "maps", "review", "promo", "info", "email", "phone", "youtube", "spotify", "mercadopago", "calendar", "telegram", "cv", "url"];

const ACTION_DEFS: Record<ActionType, ActionDef> = {
  whatsapp: { type: "whatsapp", label: "WhatsApp", icon: "💬", input: "phone", placeholder: "549351XXXXXXXX", message: true },
  instagram: { type: "instagram", label: "Instagram", icon: "📸", input: "username", placeholder: "tuusuario", prefix: "instagram.com/", message: false },
  tiktok: { type: "tiktok", label: "TikTok", icon: "🎵", input: "username", placeholder: "tuusuario", prefix: "tiktok.com/@", message: false },
  facebook: { type: "facebook", label: "Facebook", icon: "📘", input: "url", placeholder: "https://facebook.com/tupagina", message: false },
  linkedin: { type: "linkedin", label: "LinkedIn", icon: "💼", input: "url", placeholder: "https://linkedin.com/in/tuperfil", message: false },
  website: { type: "website", label: "Sitio web", icon: "🌐", input: "url", placeholder: "https://tusitio.com", message: false },
  email: { type: "email", label: "Email", icon: "✉️", input: "email", placeholder: "contacto@negocio.com", message: false },
  phone: { type: "phone", label: "Teléfono", icon: "📞", input: "phone", placeholder: "549351XXXXXXXX", message: false },
  review: { type: "review", label: "Dejar una reseña", icon: "⭐", input: "url", placeholder: "https://g.page/r/.../review", message: false },
  maps: { type: "maps", label: "Cómo llegar", icon: "📍", input: "url", placeholder: "https://maps.google.com/...", message: false },
  youtube: { type: "youtube", label: "YouTube", icon: "▶️", input: "url", placeholder: "https://youtube.com/@tucanal", message: false },
  spotify: { type: "spotify", label: "Spotify", icon: "🎧", input: "url", placeholder: "https://open.spotify.com/...", message: false },
  mercadopago: { type: "mercadopago", label: "Pagar con Mercado Pago", icon: "💳", input: "url", placeholder: "https://mpago.la/...", message: false },
  calendar: { type: "calendar", label: "Reservar turno", icon: "📅", input: "url", placeholder: "https://calendly.com/...", message: false },
  telegram: { type: "telegram", label: "Telegram", icon: "📨", input: "username", placeholder: "tucanal", prefix: "t.me/", message: false },
  cv: { type: "cv", label: "Archivo PDF", icon: "📄", input: "url", placeholder: "https://.../documento.pdf", message: false },
  // Tarjeta de promoción (ver lib/button-extras.ts): cartelito, código para copiar, foto y fecha
  // de vencimiento. El destino puede ser un WhatsApp (con el código en el mensaje) o un enlace.
  promo: { type: "promo", label: "Promoción", icon: "🏷️", input: "url", placeholder: "549351XXXXXXXX o https://...", message: true },
  // Bloque de texto: una tarjeta con información y sin link (datos de una mascota, horarios,
  // aclaraciones). El título va en "title" y el texto, en varias líneas, en "message".
  info: { type: "info", label: "Bloque de texto", icon: "📝", input: "text", placeholder: "", message: false },
  url: { type: "url", label: "Enlace", icon: "🔗", input: "url", placeholder: "https://...", message: false },
};

export function getAllActions() {
  return ACTION_ORDER.map((type) => ({ sourceField: type, ...ACTION_DEFS[type] }));
}

export function displayUsername(type: string, value: string): string {
  const def = ACTION_DEFS[type as ActionType];
  if (!def || def.input !== "username" || !value) return value || "";
  let clean = value.trim();
  if (/^https?:\/\//i.test(clean)) {
    clean = clean.replace(/^https?:\/\//i, "");
    if (def.prefix && clean.toLowerCase().startsWith(def.prefix.toLowerCase())) {
      clean = clean.slice(def.prefix.length);
    } else {
      const parts = clean.split("/").filter(Boolean);
      clean = parts[parts.length - 1] || clean;
    }
  }
  return clean.replace(/^@/, "");
}

export function buildActionLink(type: string, value: string): string {
  const clean = (value || "").trim().replace(/^@/, "");
  if (!clean) return "";
  const def = ACTION_DEFS[type as ActionType];
  // Instagram, TikTok, Telegram: usuario, @usuario o link, siempre al perfil (ver contact-card).
  if (def?.prefix) return socialProfileLink(type, clean);
  if (/^https?:\/\//i.test(clean)) return clean;
  return clean;
}
