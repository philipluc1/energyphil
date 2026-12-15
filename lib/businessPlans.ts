// Victorian small business electricity plans (Dec 2026).
//
// The rows, their fixed-price flags and their discounts/conditions come from
// lib/plansBusiness.ts, which the daily pull rewrites. Loading this module
// makes those conditions known to the pricing code (lib/planExtras.ts,
// lib/planTerms.ts), so a business row is always priced with its own
// discounts. Home pages never import it: the free check loads it on demand
// when someone picks Business, and the server imports it for business members.
import { BUSINESS_EXTRAS_INDEX, BUSINESS_EXTRAS_LIST, BUSINESS_FIXED_KEYS, BUSINESS_PLAN_DATA_DATE, BUSINESS_PLANS } from "./plansBusiness";
import { registerExtras } from "./planExtras";
import { registerFixedKeys } from "./planTerms";
import { PLANS, type PlanRow } from "./plans";
import type { Segment } from "./segment";

registerExtras(BUSINESS_EXTRAS_LIST, BUSINESS_EXTRAS_INDEX);
registerFixedKeys(BUSINESS_FIXED_KEYS);

export { BUSINESS_PLANS, BUSINESS_PLAN_DATA_DATE };

/** False until the first daily pull with business plans has run. */
export const businessPlansLoaded = BUSINESS_PLANS.length > 0;

/** Retailers with at least one Victorian business plan in our data. */
export const BUSINESS_RETAILER_COUNT = new Set(BUSINESS_PLANS.map((p) => p[0])).size;

/** The plans to price for a home or a business. */
export function plansFor(segment: Segment | null | undefined): readonly PlanRow[] {
  return segment === "business" ? BUSINESS_PLANS : PLANS;
}
