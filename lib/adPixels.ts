// Ad measurement (15 Dec 2026): Meta's pixel and Google Ads' tag, so the ads
// can learn which clicks lead to a finished check, an email and a member.
//
// Privacy, by design:
// - Off until the IDs are set in Vercel (NEXT_PUBLIC_META_PIXEL_ID,
//   NEXT_PUBLIC_GOOGLE_ADS_ID).
// - Each tag runs only for people who arrived from that network's ad (a
//   Meta/Google click id or utm_source), for 90 days after the click. People
//   who find Utilo themselves never load them.
// - Never on the dashboards, sign-in pages, or any address carrying a token;
//   never when the browser sends Global Privacy Control or Do Not Track.
// - We send event names only: never a name, email, address, bill or usage.

export type AdNetwork = "meta" | "google";
export type AdEvent = "CheckFinished" | "Lead" | "InitiateCheckout" | "StartTrial" | "Subscribe";

export const META_PIXEL_ID = (process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "").replace(/\D/g, "");
const GADS = (process.env.NEXT_PUBLIC_GOOGLE_ADS_ID ?? "").trim();
export const GOOGLE_ADS_ID = /^AW-\d+$/.test(GADS) ? GADS : "";
const GOOGLE_LABELS: Partial<Record<AdEvent, string>> = {
  Lead: (process.env.NEXT_PUBLIC_GOOGLE_ADS_LEAD_LABEL ?? "").trim(),
  StartTrial: (process.env.NEXT_PUBLIC_GOOGLE_ADS_JOIN_LABEL ?? "").trim(),
  Subscribe: (process.env.NEXT_PUBLIC_GOOGLE_ADS_JOIN_LABEL ?? "").trim(),
};

const KEY = "utilo.adclick";
const WINDOW_MS = 90 * 86400000;
const META_SOURCES = new Set(["meta", "facebook", "fb", "instagram", "ig"]);
const PAID_MEDIUMS = new Set(["cpc", "ppc", "paid", "paidsearch", "paid_search", "sem"]);

/** Which networks' ads this address came from (click ids or utm tags). */
export function adNetworksFromParams(params: URLSearchParams): AdNetwork[] {
  const src = (params.get("utm_source") ?? "").toLowerCase();
  const med = (params.get("utm_medium") ?? "").toLowerCase();
  const out: AdNetwork[] = [];
  if (params.has("fbclid") || META_SOURCES.has(src)) out.push("meta");
  if (params.has("gclid") || params.has("gbraid") || params.has("wbraid") || (src === "google" && PAID_MEDIUMS.has(med))) out.push("google");
  return out;
}

/** Pages where the tags may run: public pages and the check; /welcome only straight after joining. */
export function adPathAllowed(pathname: string, search: string, hash: string): boolean {
  if (/^\/(dashboard|account|api|auth|subscribe|r|p)(\/|$)/.test(pathname)) return false;
  if (/access_token|refresh_token|code=|token=/i.test(search + hash)) return false;
  if (pathname === "/welcome") {
    const p = new URLSearchParams(search);
    return !hash && p.get("check_email") === "1" && [...p.keys()].every((k) => k === "check_email" || k === "t");
  }
  return true;
}

type Clicks = Partial<Record<AdNetwork, number>>;
function readClicks(): Clicks {
  try { return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Clicks; } catch { return {}; }
}

/** Remembers an ad click from this address (90 days). */
export function noteAdClick(search: string, now = Date.now()): void {
  const nets = adNetworksFromParams(new URLSearchParams(search));
  if (!nets.length) return;
  const c = readClicks();
  for (const n of nets) c[n] = now;
  try { window.localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* private mode: this visit only */ }
}

function privacySignal(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  return n.globalPrivacyControl === true || n.doNotTrack === "1";
}

type W = Window & { fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; callMethod?: (...a: unknown[]) => void; loaded?: boolean; version?: string; push?: unknown }; _fbq?: unknown; dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void };

function loadMeta(w: W): void {
  if (w.fbq) return;
  // Meta's standard loader: a queue that the script empties when it arrives.
  const q: unknown[] = [];
  const fbq = ((...args: unknown[]) => { if (fbq.callMethod) fbq.callMethod(...args); else q.push(args); }) as NonNullable<W["fbq"]>;
  fbq.queue = q; fbq.loaded = true; fbq.version = "2.0"; fbq.push = fbq;
  w.fbq = fbq; w._fbq = fbq;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(s);
  // No automatic form or button scraping: only the events we send.
  fbq("set", "autoConfig", false, META_PIXEL_ID);
  fbq("init", META_PIXEL_ID);
}

function loadGoogle(w: W): void {
  if (w.gtag) return;
  w.dataLayer = w.dataLayer ?? [];
  w.gtag = function gtag() { (w.dataLayer as unknown[]).push(arguments); }; // eslint-disable-line prefer-rest-params
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_ID}`;
  document.head.appendChild(s);
  w.gtag("js", new Date());
  w.gtag("config", GOOGLE_ADS_ID, { send_page_view: false });
}

/** Loads the tags this visitor qualifies for on this page; returns which are live. */
export function ensureAdTags(): Set<AdNetwork> {
  const live = new Set<AdNetwork>();
  if (typeof window === "undefined" || (!META_PIXEL_ID && !GOOGLE_ADS_ID)) return live;
  try {
    noteAdClick(window.location.search);
    if (privacySignal() || !adPathAllowed(window.location.pathname, window.location.search, window.location.hash)) return live;
    const c = readClicks();
    const now = Date.now();
    const w = window as W;
    if (META_PIXEL_ID && c.meta && now - c.meta < WINDOW_MS) { loadMeta(w); live.add("meta"); }
    if (GOOGLE_ADS_ID && c.google && now - c.google < WINDOW_MS) { loadGoogle(w); live.add("google"); }
  } catch { /* measurement must never break the site */ }
  return live;
}

/** A page view (each page, including moves within the site). */
export function adPageView(): void {
  const live = ensureAdTags();
  try {
    if (live.has("meta")) (window as W).fbq?.("track", "PageView");
    if (live.has("google")) (window as W).gtag?.("event", "page_view", { page_path: window.location.pathname });
  } catch { /* ignore */ }
}

const META_STANDARD = new Set<AdEvent>(["Lead", "InitiateCheckout", "StartTrial", "Subscribe"]);

/** A step that matters to the ads. Value in dollars, AUD (the yearly price for a join). */
export function adEvent(e: AdEvent, opts: { value?: number } = {}): void {
  const live = ensureAdTags();
  if (!live.size) return;
  const w = window as W;
  const money = opts.value !== undefined ? { value: opts.value, currency: "AUD" } : {};
  try {
    if (live.has("meta")) {
      const params = e === "StartTrial" ? { ...money, predicted_ltv: opts.value } : money;
      if (META_STANDARD.has(e)) w.fbq?.("track", e, params);
      else w.fbq?.("trackCustom", e, params);
    }
    const label = GOOGLE_LABELS[e];
    if (live.has("google") && label) w.gtag?.("event", "conversion", { send_to: `${GOOGLE_ADS_ID}/${label}`, ...money });
  } catch { /* ignore */ }
}
