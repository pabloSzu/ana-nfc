import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { activationPath, formatCode } from "@/lib/pet-tags";
import { getSiteOrigin, isLocalSite } from "@/lib/site-url";
import CopyButton from "@/components/copy-button";

export default async function ActivatableContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = String(claims?.claims?.sub || "");
  if (!userId) redirect("/admin/login");
  const [{ data: landing }, { data: activation }] = await Promise.all([
    supabase.from("landings").select("id,activated_at,client_id").eq("id", id).eq("owner_id", userId).eq("business_type", "contact").maybeSingle(),
    supabase.from("tag_activations").select("code").eq("landing_id", id).maybeSingle(),
  ]);
  if (!landing) notFound();
  if (!activation) redirect(landing.activated_at ? `/admin/landings/${id}/editor-v2` : "/admin/paginas");
  const origin = getSiteOrigin();
  // En DEV el puerto puede variar. CopyButton completa los links relativos con el origen actual.
  const linkOrigin = isLocalSite(origin) ? "" : origin;
  const activationUrl = `${linkOrigin}${activationPath(activation.code)}`;
  const nfcUrl = `${linkOrigin}/go/${id}?s=nfc`;

  return <main className="shell admin-shell">
    <header className="page-header"><div><p className="eyebrow">Tarjeta personal · lista para vender</p><h1>El cliente la completa</h1><p className="muted">Entregale este codigo con la tarjeta. Al activarla con su email, carga sus datos y publica su pagina.</p></div></header>
    <section className="elevated-section" style={{ maxWidth: 720, display: "grid", gap: 20 }}>
      <div><small>Codigo de activacion</small><h2 style={{ letterSpacing: ".12em", marginTop: 6 }}>{formatCode(activation.code)}</h2></div>
      <div>
        <label className="label">Link para el QR privado<input readOnly value={activationUrl} /></label>
        <CopyButton text={activationUrl} label="Copiar link de activación" />
      </div>
      <div>
        <label className="label">Link permanente para grabar en el NFC<input readOnly value={nfcUrl} /></label>
        <CopyButton text={nfcUrl} label="Copiar link NFC" />
      </div>
      <p className="muted">El QR privado lleva el codigo y se entrega dentro del paquete. En la tarjeta se graba el link permanente: antes de activar abre el alta; despues abre la tarjeta personal.</p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}><Link className="btn" href="/admin/paginas">Volver a Paginas</Link><a className="btn secondary" href={activationUrl} target="_blank" rel="noreferrer">Probar activacion</a></div>
    </section>
  </main>;
}
