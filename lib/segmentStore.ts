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

/** 15 Dec 2026: free trials so far. On trial now, became paying, or ended without paying. */
export async function trialCounts(db: SupabaseClient, now = Date.now()): Promise<{ onTrial: number; converted: number; dropped: number } | null> {
  const { data, error } = await db.from("subscribers").select("id, status, trial_ends_at").not("trial_ends_at", "is", null);
  if (error || !Array.isArray(data)) return null;
  let onTrial = 0, converted = 0, dropped = 0;
  for (const r of data as { status: string | null; trial_ends_at: string | null }[]) {
    const ends = r.trial_ends_at ? new Date(r.trial_ends_at).getTime() : NaN;
    if (Number.isNaN(ends)) continue;
    if (r.status !== "active" && r.status !== "past_due") dropped++;
    else if (ends > now) onTrial++;
    else converted++;
  }
  return { onTrial, converted, dropped };
}
