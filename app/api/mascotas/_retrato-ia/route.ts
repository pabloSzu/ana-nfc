// GUARDADO SIN USAR (dic 2026): por ahora Pablo genera los retratos a mano con ChatGPT.
// La carpeta empieza con _ y Next no la publica. Para activarlo: moverla a app/api/mascotas/retrato,
// volver a poner el botón en personalizer.tsx y cargar OPENAI_API_KEY (ver docs/CHAPITAS.md).
import sharp from "sharp";
import { allow, clientIp } from "@/lib/supabase/admin";
import { isOrderPhoto, saveOrderImage } from "@/lib/order-photos";

// La IA tarda: hasta un par de minutos en el peor caso.
export const maxDuration = 180;

const PER_PERSON = 3;
const MODEL = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.6-flare";
const fail = (error: string, status = 400, left?: number) =>
  Response.json(left === undefined ? { error } : { error, left }, { status, headers: { "Cache-Control": "no-store" } });

const prompt = (animal: "dog" | "cat") => `Create a portrait of the ${animal} in the FIRST image, drawn in exactly the same illustration style as the SECOND image (the BIONFC pet tag style): warm, detailed digital illustration with soft shading and a thin dark brown outline.
Pose and framing like the second image: front-facing head and chest, both front paws resting at the bottom edge as if peeking over a ledge, the bottom cut straight across under the paws, centered, filling the frame.
Keep this exact ${animal}'s identity from the first image: breed, fur colors and markings, eye color, ear shape and size.
Only the animal. No collar, no tag, no text, no props, no shadow, no background (fully transparent).`;

// Vista previa aproximada del retrato para la chapita personalizada. No reemplaza el dibujo
// final: Pablo lo arma y lo manda por WhatsApp antes de fabricarla.
export async function POST(request: Request) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return fail("La vista previa todavía no está activada. Igual podés pedirla: el diseño te lo mandamos por WhatsApp.", 503);
  let body: { photo?: unknown; animal?: unknown };
  try { body = await request.json(); } catch { return fail("Pedido inválido."); }
  if (!isOrderPhoto(body.photo)) return fail("Primero subí la foto.");
  const animal = body.animal === "cat" ? "cat" : "dog";
  const ip = await clientIp();
  if (!(await allow("retrato:" + ip, PER_PERSON, 24 * 3600))) return fail("Ya usaste las vistas previas de hoy. El diseño final te lo mandamos por WhatsApp.", 429, 0);
  if (!(await allow("retrato:todos", Number(process.env.OPENAI_IMAGE_DAILY_MAX || 60), 24 * 3600))) return fail("Hoy hay muchas vistas previas en curso. Probá mañana o pedila igual por WhatsApp.", 429);
  try {
    const reference = new URL(`/marketing/pets/ejemplo-${animal === "cat" ? "jazmin" : "rocco"}.webp`, request.url);
    const [photo, style] = await Promise.all([body.photo, reference.href].map(async url => {
      const response = await fetch(url);
      if (!response.ok) throw new Error("No se pudo leer " + url);
      return new Blob([await response.arrayBuffer()], { type: url.endsWith(".webp") ? "image/webp" : "image/jpeg" });
    }));
    const form = new FormData();
    form.append("model", MODEL);
    form.append("image[]", photo, "mascota.jpg");
    form.append("image[]", style, "estilo.webp");
    form.append("prompt", prompt(animal));
    form.append("size", "1024x1024");
    form.append("background", "transparent");
    form.append("output_format", "png");
    form.append("quality", process.env.OPENAI_IMAGE_QUALITY || "medium");
    const response = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: "Bearer " + key }, body: form });
    const data = await response.json().catch(() => null);
    const b64 = data?.data?.[0]?.b64_json;
    if (!response.ok || typeof b64 !== "string") {
      console.error("retrato: OpenAI falló", response.status, data?.error?.message);
      return fail("No pudimos hacer la vista previa con esa foto. Probá con otra de frente o pedila igual por WhatsApp.", 502);
    }
    const webp = await sharp(Buffer.from(b64, "base64")).trim({ threshold: 1 }).resize(900, 900, { fit: "inside" }).webp({ quality: 88 }).toBuffer();
    return Response.json({ url: await saveOrderImage("retratos", webp, "image/webp") }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("retrato falló", error);
    return fail("No pudimos hacer la vista previa. Igual podés pedirla: el diseño te lo mandamos por WhatsApp.", 502);
  }
}
