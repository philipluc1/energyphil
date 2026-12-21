import { test } from "node:test";
import assert from "node:assert/strict";
import { NETWORK_PAGES, answersJsonLd, centsPerKwh, cheapestEverywhere, cheapestOn, dollars, findNetworkPage, plansAsOf } from "./cheapestPlans";
import { DISTRIBUTORS, PLAN_DATA_DATE, bestPlan, fuelOf, rankPlans } from "./plans";
import { extrasFor, membershipFeeOf } from "./planExtras";
import { averageUsage, vdoBillForUsage } from "./profileUsage";

// 21 Dec 2026: the public "cheapest electricity plans" pages (/electricity and /electricity/<network>).

test("every Victorian network has a page, at a fixed address", () => {
  assert.deepEqual(NETWORK_PAGES.map((n) => n.slug), ["citipower", "powercor", "jemena", "united-energy", "ausnet"]);
  assert.deepEqual([...NETWORK_PAGES.map((n) => n.network)].sort(), [...DISTRIBUTORS].sort());
  assert.equal(findNetworkPage("powercor")?.name, "Powercor");
  assert.equal(findNetworkPage("nowhere"), undefined);
});

test("each network lists one row per retailer, cheapest first, against the default offer", () => {
  const all = cheapestEverywhere();
  assert.equal(all.length, 5);
  for (const c of all) {
    assert.ok(c.rows.length >= 10, `${c.page.name}: at least ten retailers`);
    assert.equal(new Set(c.rows.map((r) => r.retailer)).size, c.rows.length, "one row per retailer");
    for (let i = 1; i < c.rows.length; i++) assert.ok(c.rows[i].yearly >= c.rows[i - 1].yearly, "cheapest first");
    c.rows.forEach((r, i) => { assert.equal(r.rank, i + 1); assert.equal(r.vsDefault, c.defaultOffer - r.yearly); });
    assert.equal(c.defaultOffer, Math.round(vdoBillForUsage(c.page.network, averageUsage(365))));
    assert.ok(c.rows[0].vsDefault > 0, "the cheapest plan beats the default offer");
  }
});

test("the page's cheapest plan is the plan the check picks for an average home", () => {
  for (const n of NETWORK_PAGES) {
    const c = cheapestOn(n.network)!;
    const best = bestPlan(n.network, averageUsage(365))!;
    assert.equal(c.rows[0].retailer, best.plan[0]);
    assert.equal(c.rows[0].planName, best.plan[2]);
    assert.equal(c.rows[0].yearly, Math.round(best.total));
  }
});

test("no plan with a compulsory membership fee, or that most homes can't have, is listed or picked", () => {
  for (const n of NETWORK_PAGES) {
    const ranked = rankPlans(n.network, averageUsage(365));
    const fee = ranked.filter((m) => membershipFeeOf(extrasFor(fuelOf(m.plan), m.plan[0], m.plan[2], m.plan[1])) !== null);
    for (const m of fee) assert.ok(m.restricted, `${m.plan[0]} ${m.plan[2]}: a membership-fee plan is never open`);
    const listed = new Set(cheapestOn(n.network)!.rows.map((r) => `${r.retailer}|${r.planName}`));
    for (const m of ranked.filter((x) => x.restricted)) assert.ok(!listed.has(`${m.plan[0]}|${m.plan[2]}`), `${m.plan[2]} is restricted, so not listed`);
  }
});

test("dates, dollars and cents read the way the pages print them", () => {
  assert.equal(plansAsOf().iso, PLAN_DATA_DATE);
  assert.match(plansAsOf().day, /^\d{1,2} [A-Z][a-z]+ \d{4}$/);
  assert.match(plansAsOf().month, /^[A-Z][a-z]+ \d{4}$/);
  assert.equal(dollars(1235.6), "$1,236");
  assert.equal(centsPerKwh(0.282), "28.2c");
  assert.equal(centsPerKwh(0.26), "26.0c");
});

test("the structured data repeats the page's questions and answers word for word", () => {
  const qa = [{ q: "What is the cheapest plan?", a: "It depends on your network." }];
  const j = answersJsonLd({ siteUrl: "https://www.utilo.test", path: "/electricity", name: "Cheapest plans", description: "d", crumbs: [{ name: "Utilo", path: "/" }, { name: "Cheapest plans", path: "/electricity" }], qa });
  const types = j["@graph"].map((g) => g["@type"]);
  assert.deepEqual(types, ["WebPage", "BreadcrumbList", "FAQPage"]);
  const page = j["@graph"][0] as { url: string; dateModified: string };
  assert.equal(page.url, "https://www.utilo.test/electricity");
  assert.equal(page.dateModified, PLAN_DATA_DATE);
  const crumbs = j["@graph"][1] as { itemListElement: { item: string; position: number }[] };
  assert.deepEqual(crumbs.itemListElement.map((c) => c.item), ["https://www.utilo.test", "https://www.utilo.test/electricity"]);
  const faq = j["@graph"][2] as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
  assert.equal(faq.mainEntity[0].name, qa[0].q);
  assert.equal(faq.mainEntity[0].acceptedAnswer.text, qa[0].a);
});
