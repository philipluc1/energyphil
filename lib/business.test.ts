// Run: npx tsx lib/business.test.ts
// Small business electricity (Dec 2026): the 20,000 kWh, 70/30 average, the
// small business default offer, and business rows priced with their own conditions.
import assert from "node:assert/strict";
import { billDetail, fuelOf, isBusinessRow, rankPlans, findPlanRow, countComparable, type PlanRow } from "./plans";
import { asSegment, businessAverageUsage, businessVdoBill, splitBusinessKwh, vdoBillFor } from "./segment";
import { registerExtras, type PlanExtras } from "./planExtras";
import { planPriceType, registerFixedKeys } from "./planTerms";
import { vdoBillForUsage } from "./profileUsage";

assert.equal(asSegment("business"), "business");
assert.equal(asSegment("BUSINESS"), "home");
assert.equal(asSegment(null), "home");

// 20,000 kWh a year: 14,000 peak, 6,000 off-peak.
const year = businessAverageUsage(365);
assert.deepEqual([year.peak, year.offpeak, year.shoulder, year.anytime], [14000, 6000, 0, 0]);
assert.deepEqual(splitBusinessKwh(1001), { peak: 701, offpeak: 300 });
// A quarter is a quarter of that, still 70/30.
const q = businessAverageUsage(91);
assert.equal(q.peak + q.offpeak, Math.round(20000 * 91 / 365));

// Small business default offer, CitiPower, flat: $1.5219 a day + 24.77c/kWh.
assert.equal(Math.round(businessVdoBill("Citipower", year) * 100) / 100, Math.round((1.5219 * 365 + 0.2477 * 20000) * 100) / 100);
// ESC's own figure at 10,000 kWh is $3,033 for CitiPower (within a dollar of ours).
assert.ok(Math.abs(businessVdoBill("Citipower", businessAverageUsage(365, 10000)) - 3033) < 1.5);
assert.equal(vdoBillFor("home", "Citipower", year), vdoBillForUsage("Citipower", year));
assert.notEqual(vdoBillFor("business", "Citipower", year), vdoBillFor("home", "Citipower", year));

// Business rows: flagged, priced with peak/off-peak at 70/30, and their own discounts only.
const home: PlanRow = ["Retailer A", "Citipower", "Saver", "MARKET", 1, 0.3, null, null, null, null, null];
const bizFlat: PlanRow = ["Retailer A", "Citipower", "Saver", "MARKET", 1.5, 0.28, null, null, null, null, null, null, "B"];
const bizTou: PlanRow = ["Retailer B", "Citipower", "Biz TOU", "MARKET", 1.4, null, 0.35, null, 0.18, null, null, null, "B"];
assert.equal(isBusinessRow(bizFlat), true);
assert.equal(isBusinessRow(home), false);
assert.equal(fuelOf(bizFlat), "B");
assert.equal(fuelOf(home), "E");

const tenPct: PlanExtras = {
  discounts: [{ name: "Pay on time", type: "CONDITIONAL", category: "PAY_ON_TIME", method: "percentOfBill", rate: 0.1, amount: null, threshold: null, endDate: null, description: null }],
  incentives: [], fees: [], eligibility: [], payment: [], term: null, benefitPeriod: null, coolingOffDays: null, onExpiry: null, termsUrl: null, eligibilityUrl: null,
};
// Same retailer and plan name as the home plan: the business discount applies to the business row only.
registerExtras([tenPct], { "B|Retailer A|Saver": 0 });
const flatYear = billDetail(bizFlat, year)!;
assert.ok(flatYear.discount > 0);
assert.equal(billDetail(home, { days: 365, peak: 0, shoulder: 0, offpeak: 0, anytime: 20000, cl: 0 })!.discount, 0);

// Time-of-use: 14,000 kWh at peak and 6,000 at off-peak.
const touYear = billDetail(bizTou, year)!;
assert.equal(Math.round(touYear.total * 100) / 100, Math.round((1.4 * 365 + 0.35 * 14000 + 0.18 * 6000) * 100) / 100);

// Ranking business plans: only the list given, home plans never mixed in.
const ranked = rankPlans("Citipower", year, { plans: [bizFlat, bizTou] });
assert.equal(ranked.length, 2);
assert.ok(ranked.every((m) => isBusinessRow(m.plan)));
assert.equal(countComparable("Citipower", 14000, 0, 6000, [bizFlat, bizTou]), 2);
assert.equal(findPlanRow("Retailer B", "Biz TOU", "Citipower", [bizFlat, bizTou]), bizTou);
assert.equal(findPlanRow("Retailer B", "Biz TOU", "Citipower"), null);

// A business plan's fixed price comes from its own keys.
assert.equal(planPriceType("Retailer B", "Biz TOU"), "variable");
registerFixedKeys(["Retailer B|Biz TOU"]);
assert.equal(planPriceType("Retailer B", "Biz TOU"), "fixed");

// "Small businesses only" is open to a business, closed to a home.
import { restrictionFor } from "./planExtras";
const sb: PlanExtras = { ...tenPct, discounts: [], eligibility: [{ type: "SMALL_BUSINESS", information: null, description: null }] };
assert.equal(restrictionFor(sb, "R", "P", { hasSolar: false }), "Small businesses");
assert.equal(restrictionFor(sb, "R", "P", { hasSolar: false, business: true }), null);

console.log("business ok");
