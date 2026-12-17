"use server";

import { createClient } from "@/lib/supabase/server";
import type { Review } from "./inventory";

export async function saveReview(id: string, revision: number, review: Review) {
  const db = await createClient();
  const { data, error } = await db.rpc("review_tag", {
    p_id:id, p_revision:revision, p_quality:review.quality, p_sale:review.sale, p_ref:review.ref,
  });
  return !error && typeof data === "number" ? data : null;
}
