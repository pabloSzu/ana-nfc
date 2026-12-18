import sharp from "sharp";
import { allow, clientIp } from "@/lib/supabase/admin";
import { saveOrderImage } from "@/lib/order-photos";

const MAX_BYTES = 10 * 1024 * 1024;
const fail = (error: string, status = 400) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

// Foto de la mascota para un pedido personalizado. Se vuelve a codificar en el servidor: así solo
// se guardan imágenes de verdad, achicadas y sin los datos del celular (incluida la ubicación).
export async function POST(request: Request) {
  if (!(await allow("pedido-foto:" + (await clientIp()), 20, 3600))) return fail("Subiste muchas fotos seguidas. Probá en un rato o mandala por WhatsApp.", 429);
  let file: FormDataEntryValue | null;
  try { file = (await request.formData()).get("foto"); } catch { return fail("No llegó la foto."); }
  if (!(file instanceof File) || !file.size) return fail("No llegó la foto.");
  if (file.size > MAX_BYTES) return fail("La foto es muy pesada. Probá con otra o mandala por WhatsApp.");
  try {
    const jpeg = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 })
      .rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85, mozjpeg: true }).toBuffer();
    return Response.json({ url: await saveOrderImage("fotos", jpeg, "image/jpeg") }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("pedido-foto falló", error);
    return fail("No pudimos leer esa foto. Probá con otra (JPG o PNG) o mandala por WhatsApp.");
  }
}
