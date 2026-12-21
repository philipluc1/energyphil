import { test } from "node:test";
import assert from "node:assert/strict";
import { MIN_NETWORKS, RETAILER_PAGES_LIVE, ordinal, retailerSlug, retailerSummaries } from "./retailerPages";
import { cheapestOn } from "./cheapestPlans";

// 21 Dec 2026: the per-retailer pages. Built, and switched off until the daily pull reads every plan.

test("the retailer pages stay off until the plan coverage is fixed", () => {
  assert.equal(RETAILER_PAGES_LIVE, false, "turn this test over when you switch the pages on");
});

test("addresses are plain, and unique", () => {
  assert.equal(retailerSlug("1st Energy"), "1st-energy");
  assert.equal(retailerSlug("EnergyAustralia"), "energyaustralia");
  assert.equal(retailerSlug("AGL"), "agl");
  const all = retailerSummaries();
  assert.equal(new Set(all.map((r) => r.slug)).size, all.length);
});

test("a retailer gets a page only with an open market plan on enough networks", () => {
  const all = retailerSummaries();
  assert.ok(all.length >= 10, "at least ten retailers qualify");
  for (const r of all) {
    assert.ok(r.networks.length >= MIN_NETWORKS, r.name);
    for (const n of r.networks) {
      assert.equal(n.row.offerType, "MARKET", `${r.name} on ${n.page.name}: never a standing offer`);
      const same = cheapestOn(n.page.network)!.rows.find((x) => x.retailer === r.name)!;
      assert.equal(n.row.yearly, same.yearly, "the same figure as the network page");
      assert.equal(n.row.rank, same.rank);
    }
  }
});

test("ranks read as words", () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 24].map(ordinal), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "24th"]);
});
