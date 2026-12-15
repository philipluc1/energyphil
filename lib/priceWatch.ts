import "server-only";
import { Distributor, rankPlans, topOpen, type UsageInput } from "@/lib/plans";
import { usageOrAverageFor, vdoBillFor, type Segment } from "@/lib/segment";
import { plansFor } from "@/lib/businessPlans";
import { reconcileBill } from "@/lib/billReconcile";
import type { CurrentRates } from "@/lib/billExtraction";
import { stickyPick, type PickReason } from "@/lib/stickyPick";

// Shared by app/api/cron/recheck-prices — kept separate from that route so
// the actual "what's the cheapest plan for this profile right now" logic is
// in one place, the same question the live comparator answers.

export interface WatchProfile {
  distributor: Distributor;
  billingDays: number;
  peak: number;
  shoulder: number;
  offpeak: number;
  anytime: number;
  cl: number;
  solarExportKwh?: number;
  /** Max demand in kW, for a home on a demand tariff. */
  demandKw?: number | null;
  /** Charges an EV at home (only then are EV-only plans considered). */
  ev?: boolean;
  /** Dec 2026: a small business member is priced on business plans. */
  segment?: Segment;
}

export interface WatchResult {
  bestTotal: number;
  bestRetailer: string;
  bestPlanName: string;
  /** Priced for the average home because there wasn't enough usage on file:
   *  don't compare it with their bill total. */
  average: boolean;
}

/** The member's usage, or the average Victorian home (4,000 kWh a year) when
 *  there isn't enough on file: the same rule as the dashboard. */
function watchUsage(profile: WatchProfile): { usage: UsageInput; average: boolean } {
  return usageOrAverageFor(profile.segment, {
    days: profile.billingDays,
    peak: profile.peak,
    shoulder: profile.shoulder,
    offpeak: profile.offpeak,
    anytime: profile.anytime,
    cl: profile.cl,
    solarExportKwh: profile.solarExportKwh ?? 0,
    demandKw: profile.demandKw ?? null,
  });
}

/**
 * What the member pays now, for the usage on file: the bill total when it
 * fits that usage, their own rates on that usage when it doesn't, else the
 * default offer for it (`vsBill` false). Same rule as the dashboard, so an
 * email never quotes a saving the dashboard wouldn't.
 */
export function referenceForUsage(profile: WatchProfile, referenceTotal: number | null, rates: CurrentRates | null): { total: number; vsBill: boolean } {
  const { usage, average } = watchUsage(profile);
  const vdo = vdoBillFor(profile.segment ?? "home", profile.distributor, usage);
  if (average) return { total: vdo, vsBill: false };
  const r = reconcileBill({ billTotal: referenceTotal, rates, usage, distributor: profile.distributor, business: profile.segment === "business" });
  return r.you !== null ? { total: r.you, vsBill: true } : { total: vdo, vsBill: false };
}

export function computeBest(profile: WatchProfile): WatchResult | null {
  const { usage, average } = watchUsage(profile);
  const top = topOpen(rankPlans(profile.distributor, usage, { ev: profile.ev === true, plans: plansFor(profile.segment) }));
  if (!top) return null;
  return { bestTotal: top.total, bestRetailer: top.plan[0], bestPlanName: top.plan[2], average };
}

/** The member's pick (2 Nov 2026): the stored pick while it's within the switching
 *  threshold of today's cheapest, else the cheapest. Plus near-equal retailers. */
export function computePick(profile: WatchProfile, stored: { retailer: string | null; plan: string | null } | null): (WatchResult & { reason: PickReason; nearTies: string[]; cheapestRetailer: string }) | null {
  const { usage, average } = watchUsage(profile);
  const sp = stickyPick(rankPlans(profile.distributor, usage, { ev: profile.ev === true, plans: plansFor(profile.segment) }), stored, profile.billingDays > 0 ? profile.billingDays : 91);
  if (!sp) return null;
  return {
    bestTotal: sp.pick.total,
    bestRetailer: sp.pick.plan[0],
    bestPlanName: sp.pick.plan[2],
    average,
    reason: sp.reason,
    nearTies: sp.nearTies.map((m) => m.plan[0]),
    cheapestRetailer: sp.cheapest.plan[0],
  };
}

/** Today's price of one named plan for this profile, or null if it's no longer
 *  offered (or can't be priced for this usage). Used to re-price the plan we
 *  last recommended, so a retailer raising that plan's prices is noticed. */
export function priceOfPlan(profile: WatchProfile, retailer: string | null, planName: string | null): number | null {
  if (!retailer || !planName) return null;
  const match = rankPlans(profile.distributor, watchUsage(profile).usage, { ev: true, plans: plansFor(profile.segment) }).find((m) => m.plan[0] === retailer && m.plan[2] === planName);
  return match ? match.total : null;
}

import { WORTH_SWITCHING_PER_YEAR } from "./dataPolicy";

/** Worth telling someone only if the new plan beats the previous one by at
 *  least WORTH_SWITCHING_PER_YEAR, scaled from the billing period. Filters
 *  rounding noise and the churn of small weekly repricing. */
export function isMeaningfullyCheaper(newBest: number, previousBest: number | null, billingDays = 91, minPerYear: number = WORTH_SWITCHING_PER_YEAR): boolean {
  if (previousBest === null || !Number.isFinite(previousBest)) return false;
  const days = billingDays > 0 ? billingDays : 91;
  const min = Number.isFinite(minPerYear) && minPerYear > 0 ? minPerYear : WORTH_SWITCHING_PER_YEAR;
  return ((previousBest - newBest) / days) * 365 >= min;
}

export function fmtCurrency(n: number): string {
  return "$" + n.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Whether to email a member about a cheaper gas plan (7 Nov 2026).
 * "email": it beats our last pick AND their own bill (when we have one) by the
 * alert minimum. "repick": the stored pick is stale or their bill is already
 * cheaper, so quietly make today's cheapest the new pick. "skip": nothing new.
 */
export function gasAlertDecision(i: { top: number; pickToday: number | null; lastPickTotal: number | null; billTotal: number | null; days: number; minPerYear?: number }): "email" | "repick" | "skip" {
  const lastPick = i.pickToday ?? i.lastPickTotal;
  if (i.pickToday === null && lastPick !== null && lastPick > i.top * 1.5) return "repick";
  if (!isMeaningfullyCheaper(i.top, lastPick ?? i.billTotal, i.days, i.minPerYear)) return "skip";
  if (i.billTotal !== null && !isMeaningfullyCheaper(i.top, i.billTotal, i.days, i.minPerYear)) return "repick";
  return "email";
}
