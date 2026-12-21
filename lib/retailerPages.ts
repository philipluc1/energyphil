// 21 Dec 2026: a page per retailer ("AGL electricity plans in Victoria: prices and ranking"),
// from the same figures as the network pages (lib/cheapestPlans.ts).
//
// SWITCHED OFF. On 19 Dec 2026 the daily pull priced 1,436 Victorian home rows and skipped 1,901
// plans it couldn't read (nearly every time-of-use plan, and all of one retailer's ordinary
// plans). A page that says "this retailer's cheapest plan is X, ranked 14th" is only fair to the
// retailer once we read all of its plans. While this is false the pages don't exist: every
// address is a 404, nothing links to them and they aren't in the sitemap. Set it to true once the
// pull's log shows the skipped plans are being read (see whyNotPriced in scripts/pull-plans.mjs).
export const RETAILER_PAGES_LIVE = false;

import { NETWORK_PAGES, cheapestOn, type CheapRow, type NetworkPage } from "./cheapestPlans";

/** A retailer needs a market plan anyone can have on at least this many networks to get a page. */
export const MIN_NETWORKS = 3;

export interface RetailerOnNetwork { page: NetworkPage; row: CheapRow; of: number }
export interface RetailerSummary {
  slug: string;
  name: string;
  /** Its cheapest open market plan on each network it sells on, in the site's network order. */
  networks: RetailerOnNetwork[];
}

export const retailerSlug = (name: string) => name.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** Every retailer with enough to say, A to Z. A retailer whose only open plan is its standing offer has no page. */
export function retailerSummaries(): RetailerSummary[] {
  const by = new Map<string, RetailerOnNetwork[]>();
  for (const page of NETWORK_PAGES) {
    const c = cheapestOn(page.network);
    if (!c) continue;
    for (const row of c.rows) {
      if (row.offerType !== "MARKET") continue;
      by.set(row.retailer, [...(by.get(row.retailer) ?? []), { page, row, of: c.rows.length }]);
    }
  }
  return [...by.entries()]
    .filter(([, networks]) => networks.length >= MIN_NETWORKS)
    .map(([name, networks]) => ({ slug: retailerSlug(name), name, networks }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export const findRetailer = (slug: string): RetailerSummary | undefined => retailerSummaries().find((r) => r.slug === slug);

/** "1st", "2nd", "3rd", "11th", "22nd". */
export function ordinal(n: number): string {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}
