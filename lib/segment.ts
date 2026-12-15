// Homes and small businesses (Dec 2026). Small enough for any page: the
// business plans themselves are in lib/businessPlans.ts.
import { BUSINESS_VDO, type Distributor, type UsageInput } from "./plans";
import { usageIsIncomplete, usageOrAverage, vdoBillForUsage } from "./profileUsage";

export type Segment = "home" | "business";

/** Anything stored or sent ("business", null, junk) as a segment: home unless it says business. */
export function asSegment(v: unknown): Segment {
  return v === "business" ? "business" : "home";
}

// The average small business we compare on when there's no bill (Phil, Dec 2026):
// 20,000 kWh a year, 70% of it in peak hours and 30% off-peak.
export const BUSINESS_AVG_KWH = 20000;
export const BUSINESS_PEAK_SHARE = 0.7;
/** In Victoria a business using under 40 MWh (40,000 kWh) a year is a small
 *  customer: the published plans are for them. Bigger sites get quotes. */
export const SMALL_BUSINESS_MAX_KWH = 40000;

/** A business's kWh split into peak and off-peak at the usual 70/30. */
export function splitBusinessKwh(kwh: number, peakShare = BUSINESS_PEAK_SHARE): { peak: number; offpeak: number } {
  const peak = Math.round(kwh * peakShare);
  return { peak, offpeak: Math.max(0, Math.round(kwh) - peak) };
}

/** The average small business's usage for a billing period: 20,000 kWh a year, 70/30 peak/off-peak. */
export function businessAverageUsage(days: number, annualKwh = BUSINESS_AVG_KWH, peakShare = BUSINESS_PEAK_SHARE): UsageInput {
  const d = days > 0 ? days : 91;
  const { peak, offpeak } = splitBusinessKwh((annualKwh * d) / 365, peakShare);
  return { days: d, peak, shoulder: 0, offpeak, anytime: 0, cl: 0, solarExportKwh: 0 };
}

/** The small business default offer (flat rate) priced at this usage, GST inclusive. */
export function businessVdoBill(distributor: Distributor, u: UsageInput): number {
  const v = BUSINESS_VDO[distributor];
  const kwh = u.peak + u.shoulder + u.offpeak + u.anytime + u.cl;
  return v.supply * u.days + v.usage * kwh;
}

/** The default offer for this customer, priced at their usage: the benchmark when there's no bill. */
export function vdoBillFor(segment: Segment, distributor: Distributor, u: UsageInput): number {
  return segment === "business" ? businessVdoBill(distributor, u) : vdoBillForUsage(distributor, u);
}

/** The usage to compare on: theirs, or the average home's (or small business's) when theirs isn't enough. */
export function usageOrAverageFor(segment: Segment | null | undefined, u: UsageInput): { usage: UsageInput; average: boolean } {
  if (segment !== "business") return usageOrAverage(u);
  return usageIsIncomplete(u) ? { usage: businessAverageUsage(u.days), average: true } : { usage: u, average: false };
}

/** "home" / "business" in words. */
export const SEGMENT_WORD: Record<Segment, string> = { home: "home", business: "business" };
