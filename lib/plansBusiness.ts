// Auto-generated from live CDR pull, not yet run. Victorian SMALL BUSINESS electricity plans
// (CDR customerType BUSINESS), written by scripts/pull-plans.mjs every morning. Data only:
// the code that uses it is lib/businessPlans.ts. Rows have the same columns as lib/plans.ts,
// ending in "B" so a business row is never priced with a home plan's discounts:
// [retailer, distributor, planName, offerType, supply, anytime, peak, shoulder, offpeak, controlledLoad, solarFit, demand, "B"]
// All rates GST-inclusive dollars, like the home plans.
import type { PlanRow } from "./plans";
import type { PlanExtras } from "./planExtras";

export const BUSINESS_PLAN_DATA_DATE: string | null = null;

export const BUSINESS_PLANS: PlanRow[] = [];

export const BUSINESS_FIXED_KEYS: string[] = [];

export const BUSINESS_EXTRAS_LIST: PlanExtras[] = [];

export const BUSINESS_EXTRAS_INDEX: Record<string, number> = {};
