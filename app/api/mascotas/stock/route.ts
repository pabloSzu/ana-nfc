import { createAdminClient } from "@/lib/supabase/admin";
import { cleanTagPrint } from "@/app/admin/chapitas/[id]/imprimir/tag-face";
import { available, design, matchesCatalog } from "@/app/admin/chapitas/control/inventory";
import { publicColors } from "@/app/admin/chapitas/[id]/imprimir/tag-choice";

// Un color guardado como "#000000" es el mismo "Negro" de la paleta: se cuenta una sola vez.
const paletteId = (color: string) => publicColors.find(c => c.value.toLowerCase() === color.toLowerCase())?.id ?? color;

// El catálogo solo recibe pares de modelo y color, y cómo es el frente de esa chapita (versión y si
// lleva "CHAPITA INTELIGENTE") para mostrarla tal cual. Nunca referencias, códigos ni datos de clientes.
export async function GET() {
  const looks = new Map<string, { v: number; t: boolean }>();
  try {
    const db = createAdminClient();
    for (let start=0; ; start+=200) {
      const {data,error}=await db.from("landings")
        .select("id,tag_number,button_style,tag_inventory!inner(approved,sale),tag_batches!inner(tag_print_setup,tag_print_reopened_ids,reseller)")
        .eq("tag_inventory.approved",true).eq("tag_inventory.sale","free")
        .eq("tag_print_failed",false).is("activated_at",null)
        .eq("tag_batches.reseller","").is("tag_batches.archived_at",null)
        .not("tag_batches.tag_print_setup","is",null)
        .order("id").range(start,start+199);
      if (error) throw error;
      for (const row of data) {
        const batch=[row.tag_batches].flat()[0];
        if (!batch || batch.tag_print_reopened_ids.includes(row.id)) continue;
        const print=row.button_style?.print;
        if (print?.name || print?.art || print?.front) continue;
        const face=design(cleanTagPrint(print),row.tag_number,batch.tag_print_setup);
        if (matchesCatalog(face) && available({...face,quality:"good",sale:"free",ref:"",reseller:false})) {
          const key=face.character+"/"+paletteId(face.color).toLowerCase(), look={v:face.version,t:face.titled};
          // Si hay varias del mismo dibujo y color, se muestra la más nueva y con título.
          const prev=looks.get(key);
          if (!prev || look.v>prev.v || (look.v===prev.v && look.t && !prev.t)) looks.set(key,look);
        }
      }
      if (data.length<200) break;
    }
    return Response.json({keys:[...looks.keys()],looks:Object.fromEntries(looks)},{headers:{"Cache-Control":"no-store"}});
  } catch {
    return Response.json(null,{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
