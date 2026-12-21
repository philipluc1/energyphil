// 21 Dec 2026 (Phil: "I want to win through Google search and AI when customers search").
// The figures behind the public "cheapest electricity plans" pages: /electricity (Victoria)
// and /electricity/<network> (one per power network). Worked out fresh from the same daily
// plan data as the check, the same way as the loyalty tax report, so the pages can never
// say something the check wouldn't.
//
// What a search engine or an AI assistant needs from these pages is a plain, dated answer
// it can quote ("as at 19 December 2026 the cheapest plan on Powercor is ..."), the method,
// and the source. Everything here is for an average home; a real bill gives a better answer,
// and the pages say so.

import { DISTRIBUTORS, PLAN_DATA_DATE, VDO, rankPlans, topOpen, type Distributor } from "./plans";
import { AVERAGE_ANNUAL_KWH, averageUsage, vdoBillForUsage } from "./profileUsage";

export interface NetworkPage {
  /** The address: /electricity/<slug>. */
  slug: string;
  /** The network as the plan data names it. */
  network: Distributor;
  /** How the network writes its own name. */
  name: string;
  /** Where it supplies, in a few words (each distributor's own general description). */
  area: string;
}

// The areas are general descriptions, not boundaries: networks are drawn on a map, not along
// postcodes (see lib/postcodeNetwork.ts). The pages say the bill or the check settles it.
export const NETWORK_PAGES: NetworkPage[] = [
  { slug: "citipower", network: "Citipower", name: "CitiPower", area: "Melbourne's CBD and the inner suburbs around it" },
  { slug: "powercor", network: "Powercor", name: "Powercor", area: "Melbourne's western suburbs and western and central Victoria" },
  { slug: "jemena", network: "Jemena", name: "Jemena", area: "northern and north-western Melbourne" },
  { slug: "united-energy", network: "United Energy", name: "United Energy", area: "south-eastern Melbourne and the Mornington Peninsula" },
  { slug: "ausnet", network: "AusNet Services", name: "AusNet Services", area: "Melbourne's outer northern and eastern suburbs and eastern Victoria" },
];

export const findNetworkPage = (slug: string): NetworkPage | undefined => NETWORK_PAGES.find((n) => n.slug === slug);
export const networkPageFor = (network: string): NetworkPage | undefined => NETWORK_PAGES.find((n) => n.network === network);

/** One retailer's cheapest plan that anyone can sign up to, for an average home. */
export interface CheapRow {
  rank: number;
  retailer: string;
  planName: string;
  /** A year, GST included, whole dollars. */
  yearly: number;
  /** Default offer minus this plan, a year. Can be negative (dearer than the default offer). */
  vsDefault: number;
  /** A market offer, or the retailer's standing offer (the default price). */
  offerType: "MARKET" | "STANDING";
}

export interface NetworkCheapest {
  page: NetworkPage;
  /** Cheapest first, one row per retailer. */
  rows: CheapRow[];
  /** The Victorian Default Offer for the same home, a year. */
  defaultOffer: number;
  /** The default offer's own rates: supply a day ($) and usage per kWh ($). */
  defaultRates: { supply: number; usage: number };
  /** How many plans we priced on this network, and from how many retailers. */
  plans: number;
  retailers: number;
}

/** How many retailers a network page lists. */
export const ROWS_SHOWN = 10;

/**
 * The cheapest open plan from each retailer on a network, for an average home
 * (4,000 kWh a year, single rate, no solar). Members-only and other restricted
 * offers are left out, exactly as the check never picks them as the best plan.
 * Null when there is no open plan to show (the data hasn't loaded).
 */
export function cheapestOn(network: Distributor): NetworkCheapest | null {
  const page = networkPageFor(network);
  if (!page) return null;
  const u = averageUsage(365);
  const ranked = rankPlans(network, u, {});
  if (!topOpen(ranked)) return null;
  const defaultOffer = Math.round(vdoBillForUsage(network, u));
  const seen = new Set<string>();
  const rows: CheapRow[] = [];
  for (const m of ranked) {
    if (m.restricted) continue;
    const retailer = m.plan[0];
    if (seen.has(retailer)) continue;
    seen.add(retailer);
    const yearly = Math.round(m.total);
    rows.push({ rank: rows.length + 1, retailer, planName: m.plan[2], yearly, vsDefault: defaultOffer - yearly, offerType: m.plan[3] === "STANDING" ? "STANDING" : "MARKET" });
  }
  return {
    page,
    rows,
    defaultOffer,
    defaultRates: { supply: VDO[network].supply, usage: VDO[network].usage },
    plans: ranked.length,
    retailers: new Set(ranked.map((m) => m.plan[0])).size,
  };
}

/** Every network, in the order the rest of the site lists them. */
export function cheapestEverywhere(): NetworkCheapest[] {
  const out: NetworkCheapest[] = [];
  for (const network of DISTRIBUTORS) {
    const c = cheapestOn(network);
    if (c) out.push(c);
  }
  return out;
}

/** The date of the plan data, three ways: ISO for machines, "19 December 2026" and "December 2026" for people. */
export function plansAsOf(): { iso: string; day: string; month: string } {
  const d = new Date(`${PLAN_DATA_DATE}T00:00:00Z`);
  return {
    iso: PLAN_DATA_DATE,
    day: d.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
    month: d.toLocaleDateString("en-AU", { month: "long", year: "numeric", timeZone: "UTC" }),
  };
}

export const AVERAGE_HOME_KWH = AVERAGE_ANNUAL_KWH;
export const dollars = (n: number) => "$" + Math.round(n).toLocaleString("en-AU");
/** "24.7c" from 0.2468. */
export const centsPerKwh = (rate: number) => `${(Math.round(rate * 1000) / 10).toLocaleString("en-AU", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}c`;

/** A question and its plain answer: shown on the page and repeated in its structured data, word for word. */
export interface QA { q: string; a: string }

/** JSON-LD for a page of questions and answers, with its place in the site. */
export function answersJsonLd(o: { siteUrl: string; path: string; name: string; description: string; crumbs: { name: string; path: string }[]; qa: QA[] }) {
  const url = `${o.siteUrl}${o.path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#page`,
        url,
        name: o.name,
        description: o.description,
        inLanguage: "en-AU",
        dateModified: PLAN_DATA_DATE,
        isPartOf: { "@id": `${o.siteUrl}/#website` },
        publisher: { "@id": `${o.siteUrl}/#organization` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: o.crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: `${o.siteUrl}${c.path === "/" ? "" : c.path}` })),
      },
      {
        "@type": "FAQPage",
        mainEntity: o.qa.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
      },
    ],
  };
}
