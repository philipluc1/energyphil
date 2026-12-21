import { test } from "node:test";
import assert from "node:assert/strict";
import { BUSINESS_PLUS_NAME, PLUS_NAME, annualCentsFor, listPriceFor, perWeekWords, plusNameFor, timesPrice, trialLine, yearlyPrice } from "./pricingPlans";
import { cheaperForLead, followUpMembership, followUpWeek, inviteFollowUp, leadInvite, resultEmail } from "./emailTemplates";

// 21 Dec 2026 (Phil): Utilo Plus for Business is $99 a year. Homes are unchanged.

test("a business pays the business price on the yearly plan; a home pays the home price", () => {
  const duringSpecial = Date.parse("2027-01-15T00:00:00Z");
  const afterSpecial = Date.parse("2027-02-02T00:00:00Z");
  assert.equal(listPriceFor("annual", "business", duringSpecial), 9900);
  assert.equal(listPriceFor("annual", "business", afterSpecial), 9900); // no New Year special for business
  assert.equal(listPriceFor("annual", "home", duringSpecial), 4500);
  assert.equal(listPriceFor("annual", "home", afterSpecial), 5500);
  assert.equal(listPriceFor("annual", undefined, duringSpecial), 4500); // nothing said: a home
});

test("the business price in words", () => {
  assert.equal(annualCentsFor("business"), 9900);
  assert.deepEqual(yearlyPrice("business"), { cents: 9900, annual: "$99", perWeek: "$1.90", yearLine: "$99 a year, $1.90 a week" });
  assert.equal(yearlyPrice("home").yearLine, "$45 a year, 87c a week");
  assert.equal(perWeekWords("business"), "about $1.90 a week");
  assert.equal(plusNameFor("business"), BUSINESS_PLUS_NAME);
  assert.equal(plusNameFor("home"), PLUS_NAME);
  assert.match(trialLine("annual", "business") ?? "", /then \$99 a year/);
  assert.match(trialLine() ?? "", /then \$45 a year/);
});

test("N times the price is worked out on the price that customer pays", () => {
  assert.equal(timesPrice(995, "business"), "10");
  assert.equal(timesPrice(250, "business"), "2.5");
  assert.equal(timesPrice(150, "business"), null); // under 2x of $99
  assert.equal(timesPrice(150, "home"), "3.3");
});

const origin = "https://utilo.test";
const unsubscribeUrl = `${origin}/u`;

test("a business lead's emails quote $99 and link to the business page, never the home price", () => {
  const emails = [
    resultEmail({ origin, retailer: "Acme Energy", planName: "Biz Saver", yearly: 995, vsBill: true, unsubscribeUrl, business: true }),
    followUpMembership({ origin, unsubscribeUrl, nowYear: 5200, bestYear: 4205, business: true }),
    followUpWeek({ origin, retailer: "Acme Energy", planName: "Biz Saver", yearly: 995, unsubscribeUrl, business: true }),
    leadInvite({ origin, retailer: "Acme Energy", planName: "Biz Saver", yearly: 995, unsubscribeUrl, checkedOn: "20 December", business: true }),
    inviteFollowUp({ origin, retailer: "Acme Energy", yearly: 995, unsubscribeUrl, business: true }),
    cheaperForLead({ origin, previousRetailer: null, retailer: "Acme Energy", planName: "Biz Saver", yearly: 300, unsubscribeUrl, business: true }),
  ];
  for (const e of emails) {
    assert.match(e.html, /\$99/, e.subject);
    assert.doesNotMatch(e.html, /\$45|\$55|Founding price|founding price/, e.subject);
    assert.match(e.html, /https:\/\/utilo\.test\/business/, e.subject);
    assert.doesNotMatch(e.html, /utilo\.test\/pricing/, e.subject);
    assert.match(e.html, /Utilo Plus for Business/, e.subject);
  }
});

test("a home lead's emails still quote the home price and link to the pricing page", () => {
  const emails = [
    resultEmail({ origin, retailer: "Acme Energy", planName: "Home Saver", yearly: 619, vsBill: true, unsubscribeUrl }),
    followUpMembership({ origin, unsubscribeUrl, nowYear: 2100, bestYear: 1481 }),
    followUpWeek({ origin, retailer: "Acme Energy", planName: "Home Saver", yearly: 619, unsubscribeUrl }),
    leadInvite({ origin, retailer: "Acme Energy", planName: "Home Saver", yearly: 619, unsubscribeUrl, checkedOn: "20 December" }),
    inviteFollowUp({ origin, retailer: "Acme Energy", yearly: 619, unsubscribeUrl }),
    cheaperForLead({ origin, previousRetailer: null, retailer: "Acme Energy", planName: "Home Saver", yearly: 120, unsubscribeUrl }),
  ];
  for (const e of emails) {
    assert.match(e.html, /\$45/, e.subject);
    assert.doesNotMatch(e.html, /\$99|for Business/, e.subject);
    assert.match(e.html, /utilo\.test\/pricing/, e.subject);
  }
});
