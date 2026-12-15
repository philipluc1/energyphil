import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Segment } from "./segment";

// Which members and leads are small businesses (Dec 2026). Read on its own,
// so a database that hasn't had the `segment` column added yet keeps working:
// everyone is then priced as a home, exactly as before.

/** Ids of the rows marked business in subscribers or leads (empty if the column isn't there yet). */
export async function businessIds(db: SupabaseClient, table: "subscribers" | "leads"): Promise<Set<string>> {
  const { data, error } = await db.from(table).select("id").eq("segment", "business");
  if (error || !Array.isArray(data)) return new Set();
  return new Set((data as { id: string }[]).map((r) => r.id));
}

/** One row's segment: business only when the row says so. */
export async function segmentOfRow(db: SupabaseClient, table: "subscribers" | "leads", id: string): Promise<Segment> {
  const { data, error } = await db.from(table).select("segment").eq("id", id).maybeSingle();
  return !error && (data as { segment?: unknown } | null)?.segment === "business" ? "business" : "home";
}
