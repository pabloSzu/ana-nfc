import { createAdminClient } from "@/lib/supabase/admin";
import { cleanTagPrint } from "@/app/admin/chapitas/[id]/imprimir/tag-face";
import { available, design, matchesCatalog } from "@/app/admin/chapitas/control/inventory";

// El catálogo solo recibe pares de modelo y color. Nunca referencias, códigos ni datos de clientes.
export async function GET() {
  const keys = new Set<string>();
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
          keys.add(face.character+"/"+face.color.toLowerCase());
        }
      }
      if (data.length<200) break;
    }
    return Response.json([...keys],{headers:{"Cache-Control":"no-store"}});
  } catch {
    return Response.json(null,{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
