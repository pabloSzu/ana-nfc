"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { newActivationCode, newTagSlug } from "@/lib/pet-tags";

// Crea una tarjeta fisica sin datos personales. El comprador la reclama con el codigo impreso y
// completa nombre, foto, cargo y enlaces desde /mi, sin que el staff tenga que armar la pagina.
export async function createActivatableContact() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = String(claims?.claims?.sub || "");
  if (!userId) redirect("/admin/login");

  const { data: landing, error } = await supabase.from("landings").insert({
    owner_id: userId,
    client_id: null,
    business_name: "Tarjeta personal sin activar",
    slug: newTagSlug().replace(/^m-/, "t-"),
    business_type: "contact",
    template: "professional",
    plan: "annual",
    published: false,
    primary_color: "#343d31",
    background_color: "#e9eae2",
    button_style: { contactTheme: "essential", contactLayout: "card" },
  }).select("id").single();
  if (error || !landing) redirect(`/admin/paginas?error=${encodeURIComponent(error?.message || "No se pudo crear la tarjeta.")}`);

  const code = newActivationCode();
  const { error: codeError } = await supabase.from("tag_activations").insert({ landing_id: landing.id, code });
  if (codeError) {
    await supabase.from("landings").delete().eq("id", landing.id).eq("owner_id", userId);
    redirect(`/admin/paginas?error=${encodeURIComponent("No se pudo generar el codigo de activacion.")}`);
  }
  revalidatePath("/admin/paginas");
  redirect(`/admin/paginas/tarjeta-activable/${landing.id}`);
}
