import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatCode } from "@/lib/pet-tags";
import { cleanTagPrint } from "../[id]/imprimir/tag-face";
import { design, type Unit } from "./inventory";
import Control from "./control";

export default async function Page({searchParams}:{searchParams: Promise<{lote?:string}>}) {
  const db = await createClient();
  const owner = (await db.auth.getClaims()).data?.claims?.sub;
  if (!owner) redirect("/admin/login");
  if (!(await db.rpc("is_staff")).data) redirect("/mi");
  const { lote } = await searchParams;
  const fail = <section><h1>Control de chapitas</h1><p>No pudimos leer el inventario. Verificá la migración de stock y volvé a intentar.</p>
    {process.env.NODE_ENV === "development" && <Link href="/admin/chapitas/control/demo">Probar con un lote de ejemplo</Link>}</section>;
  const rows: Unit[] = [];
  for (let start=0; ; start+=100) {
    const { data, error } = await db.from("landings")
      .select("id,tag_number,button_style,tag_print_failed,tag_batches!inner(id,name,reseller,tag_print_setup,tag_print_reopened_ids),tag_inventory(approved,sale,order_ref,revision),tag_activations(code)")
      .eq("owner_id",owner).eq("tag_batches.owner_id",owner).is("activated_at",null).is("tag_batches.archived_at",null)
      .not("tag_batches.tag_print_setup","is",null).order("batch_id").order("tag_number").order("id").range(start,start+99);
    if (error) return fail;
    for (const row of data) {
      const b = [row.tag_batches].flat()[0];
      if (!b || b.tag_print_reopened_ids.includes(row.id)) continue;
      const inv = [row.tag_inventory].flat()[0];
      rows.push({ ...design(cleanTagPrint(row.button_style?.print),row.tag_number,b.tag_print_setup),
        id:row.id, number:row.tag_number, batch:b.id, lot:b.name, reseller:!!b.reseller,
        code:formatCode([row.tag_activations].flat()[0]?.code || ""), revision:inv?.revision ?? 0,
        quality:row.tag_print_failed ? "bad" : inv?.approved ? "good" : "pending", sale:inv?.sale ?? "free", ref:inv?.order_ref ?? "" });
    }
    if (data.length<100) break;
  }
  return <Control initial={rows} batch={lote} />;
}
