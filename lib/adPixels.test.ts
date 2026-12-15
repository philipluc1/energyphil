// Run: npx tsx lib/adPixels.test.ts
// 15 Dec 2026: which visitors and pages the ad tags may run on.
import assert from "node:assert/strict";
import { adNetworksFromParams, adPathAllowed } from "./adPixels";

const p = (s: string) => new URLSearchParams(s);
assert.deepEqual(adNetworksFromParams(p("utm_source=meta&utm_medium=paid&utm_campaign=x")), ["meta"]);
assert.deepEqual(adNetworksFromParams(p("fbclid=abc")), ["meta"]);
assert.deepEqual(adNetworksFromParams(p("utm_source=instagram")), ["meta"]);
assert.deepEqual(adNetworksFromParams(p("gclid=abc")), ["google"]);
assert.deepEqual(adNetworksFromParams(p("utm_source=google&utm_medium=cpc")), ["google"]);
// Google organic or a newsletter link isn't an ad click.
assert.deepEqual(adNetworksFromParams(p("utm_source=google&utm_medium=organic")), []);
assert.deepEqual(adNetworksFromParams(p("utm_source=newsletter")), []);
assert.deepEqual(adNetworksFromParams(p("")), []);

// Pages
assert.equal(adPathAllowed("/", "", ""), true);
assert.equal(adPathAllowed("/check", "?utm_source=meta", ""), true);
assert.equal(adPathAllowed("/business", "", ""), true);
for (const blocked of ["/dashboard", "/dashboard/login", "/account", "/api/lead", "/subscribe/x", "/r/ABC123", "/p/partner"]) {
  assert.equal(adPathAllowed(blocked, "", ""), false, blocked);
}
// Never an address with a sign-in token.
assert.equal(adPathAllowed("/check", "?code=abc", ""), false);
assert.equal(adPathAllowed("/", "", "#access_token=x"), false);
// Welcome: only straight back from paying.
assert.equal(adPathAllowed("/welcome", "?check_email=1", ""), true);
assert.equal(adPathAllowed("/welcome", "?check_email=1&t=1", ""), true);
assert.equal(adPathAllowed("/welcome", "", ""), false);
assert.equal(adPathAllowed("/welcome", "?check_email=1", "#access_token=x"), false);
assert.equal(adPathAllowed("/welcome", "?session_id=cs_123&check_email=1", ""), false);
console.log("adPixels ok");
