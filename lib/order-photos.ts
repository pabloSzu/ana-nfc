import "server-only";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

// Fotos que suben en el personalizador antes de pedir (y las vistas previas con IA). Van al bucket
// público de siempre, en pedidos/, con un nombre imposible de adivinar: el link viaja en el
// WhatsApp del pedido. No tienen dueño ni se asocian a nadie.
const BUCKET = "landing-assets";
const FOLDER = "pedidos";

export function orderPhotoPrefix() {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${FOLDER}/`;
}

export function isOrderPhoto(url: unknown): url is string {
  return typeof url === "string" && url.startsWith(orderPhotoPrefix()) && /^[\w/-]+\.(jpg|webp)$/.test(url.slice(orderPhotoPrefix().length));
}

export async function saveOrderImage(kind: "fotos" | "retratos", data: Buffer, type: "image/jpeg" | "image/webp"): Promise<string> {
  const month = new Date().toISOString().slice(0, 7);
  const path = `${FOLDER}/${kind}/${month}/${randomUUID()}.${type === "image/jpeg" ? "jpg" : "webp"}`;
  const db = createAdminClient();
  const { error } = await db.storage.from(BUCKET).upload(path, data, { contentType: type, upsert: false, cacheControl: "31536000" });
  if (error) throw error;
  return db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}
