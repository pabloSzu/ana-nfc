import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { assignLandingClient, deleteLanding, newLanding, publish, renameLanding } from "../actions";
import LandingCreationForm from "../landing-creation-form";
import ModalTrigger from "../modal-trigger";
import Toast from "@/components/toast";
import { AdminThemeBackdrop } from "@/components/admin-theme";
import { IconFileText, IconPlus, IconUsers } from "@/components/icons";
import { effectiveRedirect, planOf, planStatus } from "@/lib/landing-plan";
import { withAutoFallback } from "@/lib/landing-fallback";
import { templateChoices } from "@/lib/business-templates";
import PagesList, { type PageKind, type PageRow, type PageView } from "./pages-list";
import { parsePageSort } from "@/lib/page-sort";
import { createActivatableContact } from "./contact-activation-actions";

type SearchParams = Promise<{ q?: string | string[]; type?: string | string[]; view?: string | string[]; renewal?: string | string[]; sort?: string | string[] }>;
type ViewCount = { landing_id: string; total?: number | string | null; last_30_days?: number | string | null };
const value = (item: string | string[] | undefined) => typeof item === "string" ? item : "";

export default async function PagesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  if (value(params.type) === "pet") redirect("/admin/chapitas/fichas");
  const initialKind = (["landing", "contact", "direct"].includes(value(params.type)) ? value(params.type) : "all") as PageKind | "all";
  // renewal=due y type=unassigned son los links viejos (Inicio, aviso de páginas sin cliente).
  const initialView = (["attention", "published", "draft"].includes(value(params.view)) ? value(params.view) : value(params.renewal) === "due" || value(params.type) === "unassigned" ? "attention" : "all") as PageView;
  const initialQuery = value(params.q).trim().slice(0, 100);
  const initialSort = parsePageSort(value(params.sort));
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const userId = String(authData?.claims?.sub || "");
  if (!userId) redirect("/admin/login");

  const [{ data: clients }, { data: allPages }, { data: viewCounts, error: viewCountsError }, { data: pendingActivations }] = await Promise.all([
    supabase.from("clients").select("id,name").eq("owner_id", userId).order("name"),
    // Las chapitas de un lote que todavía no se vendieron no son páginas: se ven en Chapitas.
    supabase.from("landings").select("*, actions(type,url,enabled,position)").eq("owner_id", userId).or("business_type.is.null,business_type.neq.pet").order("created_at", { ascending: false }),
    supabase.from("landing_view_counts").select("landing_id,total,last_30_days"),
    supabase.from("tag_activations").select("landing_id"),
  ]);
  // Las plantillas viven en su propio panel (/admin/plantillas), no en esta lista.
  const pages = (allPages || []).filter((page) => !page.template_name);
  if (viewCountsError) console.error("No se pudieron cargar las estadísticas de visitas", { code: viewCountsError.code, message: viewCountsError.message });
  const clientsById = new Map((clients || []).map((client) => [client.id, client]));
  const viewsById = new Map<string, ViewCount>((viewCounts || []).map((row) => [String(row.landing_id), row as ViewCount]));
  const activationIds = new Set((pendingActivations || []).map((row) => String(row.landing_id)));

  const rows: PageRow[] = (pages || []).map((raw) => {
    const page = withAutoFallback(raw);
    const plan = planOf(page);
    const kind: PageKind = plan === "direct" ? "direct" : page.business_type === "contact" ? "contact" : page.business_type === "pet" ? "pet" : "landing";
    const status = planStatus(page);
    const client = page.client_id ? clientsById.get(page.client_id) : null;
    const views = viewsById.get(page.id);
    // Lo que pide que hagas algo, dicho como tarea. Un borrador no se cuenta: todavía no se vendió.
    const renewal = !page.published ? ""
      : status.key === "direct-missing" ? "Cargá el link que abre el producto."
      : status.key === "expiring" ? "Avisale al cliente para renovar."
      : status.key === "expired" ? (status.label.includes("falta") ? "Vencida y sin link de respaldo: avisale o cargá uno." : "Vencida: avisale, o renovala si ya pagó.")
      : "";
    const activationPending = kind === "contact" && activationIds.has(page.id);
    const attention = [renewal, activationPending ? "Esperando que el comprador la active." : client ? "" : "Asignale un cliente."].filter(Boolean).join(" ");
    return {
      id: page.id,
      name: page.business_name,
      slug: kind === "pet" ? page.pet_slug || page.slug : page.slug,
      kind,
      published: Boolean(page.published),
      activationPending,
      clientId: client?.id || null,
      clientName: client?.name || "",
      status: page.published || kind === "direct" ? { label: status.label, tone: status.tone } : { label: "Borrador", tone: "muted" },
      destination: kind === "direct" ? String(page.redirect_url || "") : String(effectiveRedirect(page) || ""),
      attention,
      createdAt: String(page.created_at || ""),
      updatedAt: String(page.updated_at || page.created_at || ""),
      expiresAt: page.expires_at ? String(page.expires_at) : "",
      views: { total: Number(views?.total) || 0, last30: Number(views?.last_30_days) || 0 },
      avatar: { business_name: page.business_name, business_type: page.business_type, logo_url: page.logo_url, logo_style: page.logo_style, primary_color: page.primary_color },
    };
  });
  const returnTo = "/admin/paginas";

  return <main className="shell admin-shell admin-library-page">
    <AdminThemeBackdrop />
    <Suspense fallback={null}><Toast /></Suspense>
    <header className="library-page-header">
      <div><p className="eyebrow">Experiencias digitales</p><h1>Páginas</h1><p className="muted">Landings, tarjetas personales y links directos. Los lotes de chapitas y las mascotas activadas están en «Mascotas».</p></div>
      <div className="library-page-actions"><form action={createActivatableContact}><button className="btn" type="submit"><IconPlus /> Tarjeta para activar</button></form>{clients?.length ? <><ModalTrigger label="Nueva landing" icon={<IconPlus />} title="Nueva landing" description="Elegí el cliente al que pertenece." variant="secondary"><LandingCreationForm clients={clients} action={newLanding} kind="custom" returnTo={returnTo} templates={templateChoices(allPages || [])} /></ModalTrigger><ModalTrigger label="Nueva tarjeta manual" icon={<IconPlus />} title="Nueva tarjeta personal" description="Para armarla vos y asignarla a un cliente." variant="secondary"><LandingCreationForm clients={clients} action={newLanding} kind="contact" returnTo={returnTo} /></ModalTrigger><ModalTrigger label="Nuevo link directo" icon={<IconPlus />} title="Nuevo link directo" description="El producto abre un solo link. Queda publicado y vas directo a grabar el NFC." variant="secondary"><LandingCreationForm clients={clients} action={newLanding} kind="direct" returnTo={returnTo} /></ModalTrigger></> : null}</div>
    </header>

    {viewCountsError && <aside className="admin-assignment-warning"><IconFileText /><p><strong>No se pudieron cargar las visitas.</strong><span>Las páginas siguen funcionando, pero las estadísticas no están disponibles en este momento.</span></p></aside>}

    <section className="elevated-section">
      {!rows.length
        ? <div className="empty-state"><IconFileText /><strong>Todavía no hay páginas</strong><p className="muted">Creá un cliente y después agregale su primera landing, tarjeta o link directo. Las mascotas se ven en su propia sección.</p></div>
        : <PagesList rows={rows} clients={clients || []} initialKind={initialKind} initialView={initialView} initialQuery={initialQuery} initialSort={initialSort} actions={{ publish, rename: renameLanding, remove: deleteLanding, assign: assignLandingClient }} />}
    </section>
  </main>;
}
