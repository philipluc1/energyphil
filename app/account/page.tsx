"use client";

import Icon from "../components/Icon";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase, supabaseConfigured } from "@/lib/supabaseClient";
import { findPlan, fmtPrice, PLUS_NAME, PLUS_SHORT, perWeekWords, plusNameFor } from "@/lib/pricingPlans";
import { accumulatedSavings, mergeChecks, monthlySavings, type SavedCheck } from "@/lib/savings";
import { RETAILER_COUNT, findPlanRow } from "@/lib/plans";
import { useBusinessPlans } from "@/lib/useBusinessPlans";
import { switchedPlanNow } from "@/lib/switched";
import SiteHeader from "../components/SiteHeader";
import DashHeader from "../components/DashHeader";
import JoinDirect from "../components/JoinDirect";
import { TipCarousel } from "../components/EnergyTips";
import PlanAside, { type PlanAsideData } from "../components/PlanAside";
import Disclosures from "../components/Disclosures";
import BillCheckCard from "../components/BillCheckCard";
import BillExplainer from "../components/BillExplainer";
import { cleanBillCheck, type BillCheck } from "@/lib/billCheck";
import SavingsChart from "../components/SavingsChart";
import FunEquivalents from "../components/FunEquivalents";
import MovingCard from "../components/MovingCard";
import UsageCard from "../components/UsageCard";
import GasDashboard, { GasAside } from "../components/GasDashboard";
import GasCards, { GasHome } from "../components/GasCards";
import { GAS_ZONES, TYPICAL_MJ_PER_DAY, bestGasPlan, gasDataReady, type GasZone } from "@/lib/gasPlans";
import { guessGasZoneFromPostcode } from "@/lib/postcodeGas";
import type { GasMember } from "../components/GasDashboard";
import gd from "../components/gasdash.module.css";
import { shapeForProfile } from "@/lib/usageShape";
import DashTabs, { type TabDef } from "../components/DashTabs";
import { RETAILER_LINKS } from "@/lib/retailerLinks";
import { WORTH_SWITCHING_PER_YEAR } from "@/lib/dataPolicy";
import { useCountUp } from "@/lib/useCountUp";
import { useColorScheme } from "@/lib/useColorScheme";
import { DASH_THEMES, DEFAULT_DASH_THEME, isDashTheme, type DashThemeId } from "@/lib/dashThemes";
import ProfilePanels, { type ProfileData } from "../components/ProfilePanels";
import type { LatestCheck } from "../components/LatestCheckCard";
import { VerdictCard, CompareSection, MemberMarket, summariseComparison, billCheckFacts, type ComparisonInput, type Period } from "../components/DashboardComparison";
import PlanBand from "../components/PlanBand";
import { MiddayCard } from "../components/MiddaySaver";
import { ForecastCard } from "../components/BillForecast";
import { CountdownCard, LikeYoursCard } from "../components/HomeCards";
import InstallBanner from "../components/InstallBanner";
import UpgradePlans from "../components/UpgradePlans";
import type { Distributor } from "@/lib/plans";
import { DEFAULT_PROFILE, estimateWithBill, type HomeProfile } from "@/lib/profileUsage";
import { kwhFromBill } from "@/lib/billReconcile";
import { EMPTY_RATES_FORM, ratesFromForm, ratesToForm } from "@/lib/currentRates";
import SolarCard from "../components/SolarCard";
import { FREE_SHOWS_NAMES, PRICE_CHANGE_CLAUSE } from "@/lib/dataPolicy";
import BillPhotoUpload from "../components/BillPhotoUpload";
import BillTracker from "../components/BillTracker";
import BillPagePrompt from "../components/BillPagePrompt";
import BillReview from "../components/BillReview";
import BillInbox from "../components/BillInbox";
import MoneyFoundCard from "../components/MoneyFoundCard";
import { withGasReference } from "@/lib/gasReference";
import { isSingleRate, normaliseRates, shouldAskForAnotherPage, type CurrentRates, type ExtractedBill } from "@/lib/billExtraction";
import SwitchReminder from "../components/SwitchReminder";
import ReviewCard from "../components/ReviewCard";
import EmailResultsButton from "../components/EmailResultsButton";
import { DeleteDataCard, MemberSettings } from "../components/MemberSettings";
import { activityWords, marketActivity } from "@/lib/marketActivity";
import styles from "./account.module.css";

/** YYYY-MM-DD for today where the person is. */
function localDay(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Passwordless sign-in: there's no separate "create an account" step — the
// first time someone enters their email here, Supabase Auth creates the
// account and emails them a one-click link; every time after, the same form
// just signs them back in. Once signed in, the RLS policy added in
// supabase/schema.sql ("subscriber can view own record") lets this page read
// their own row straight out of the subscribers table — nobody else's.

interface SubscriberSummary {
  plan: string;
  status: string;
  amount_cents: number | null;
  currency: string;
  current_period_end: string | null;
  created_at: string;
  // Added for the "your tariff" card below — the plan this subscriber was
  // last matched to, and the network/solar context needed to price it the
  // same way /check does.
  distributor: string | null;
  baseline_retailer: string | null;
  baseline_plan_name: string | null;
  /** The plan we last recommended (the daily job's pick). */
  last_notified_retailer?: string | null;
  last_notified_plan_name?: string | null;
  billing_days: number | null;
  has_solar: boolean | null;
  solar_export_kwh: number | null;
  demand_kw?: number | null;
  switched_at: string | null;
  switched_to: string | null;
  customer_name: string | null;
  address: string | null;
  suburb: string | null;
  postcode: string | null;
  nmi: string | null;
  current_retailer: string | null;
  current_plan_name: string | null;
  tariff_type: string | null;
  usage_mode: string | null;
  peak_kwh: number | null;
  shoulder_kwh: number | null;
  offpeak_kwh: number | null;
  anytime_kwh: number | null;
  controlled_load_kwh: number | null;
  home_profile: Record<string, unknown> | null;
  gas_zone: string | null;
  gas_billing_days: number | null;
  gas_mj: number | null;
  gas_reference_total: number | null;
  gas_current_plan_name: string | null;
  gas_current_retailer?: string | null;
  gas_rates?: { supply: number | null; usage: number | null } | null;
  gas_best_retailer: string | null;
  gas_best_plan_name: string | null;
  gas_best_total: number | null;
  gas_updated_at: string | null;
  reference_total: number | null;
  current_rates?: CurrentRates | null;
  current_price_type?: string | null;
  current_price_fixed_until?: string | null;
  discount_ends_at?: string | null;
  bill_check?: unknown;
  /** Dec 2026: "business" for a small business member. */
  segment?: string | null;
  /** 15 Dec 2026: the end of a free trial (first charge), if they started on one. */
  trial_ends_at?: string | null;
}

interface EpisodeRow {
  started_at: string;
  ended_at: string | null;
  daily_rate: number;
  best_retailer: string | null;
  best_plan_name: string | null;
}

type Stage = "loading" | "signedOut" | "signedIn";

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

function fmtDollars(n: number): string {
  return "$" + n.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtWhole(n: number): string {
  return "$" + Math.round(n).toLocaleString("en-AU");
}

type Tab = "compare" | "market" | "rewards" | "home" | "savings" | "membership";

// Phones and narrow windows (no side column): the market and the rewards get
// their own swipeable tabs instead of side cards (1 Nov 2026).
const NARROW = "(max-width: 1100px)";
function useNarrow(): boolean {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(NARROW); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}
// Old links (#read-bill, #join) still land on the right tab.
const TAB_FROM_HASH: Record<string, Tab> = {
  compare: "compare", market: "market", rewards: "rewards", home: "home", savings: "savings", "read-bill": "savings", "bill-inbox": "savings", membership: "membership", join: "membership", "gas-bill": "home",
};

function statusLabel(status: string): string {
  if (status === "active") return "Active";
  if (status === "canceled") return "Canceled";
  if (status === "past_due") return "Payment past due";
  return status;
}

export default function AccountPage() {
  const router = useRouter();
  // Lazy initial value rather than a synchronous setState in the effect
  // below — when Supabase isn't configured there's never a session to wait
  // on, so the signed-out state is known up front.
  const [stage, setStage] = useState<Stage>(() => (supabase ? "loading" : "signedOut"));
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [loginEmail, setLoginEmail] = useState("");
  const [linkSent, setLinkSent] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [notMember, setNotMember] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const [sub, setSub] = useState<SubscriberSummary | null>(null);
  const [billMsg, setBillMsg] = useState("");
  // A bill just read, waiting for the member to check it before it's saved.
  const [pendingBill, setPendingBill] = useState<{ bill: ExtractedBill; pages: Blob[]; n: number } | null>(null);
  const [billSaving, setBillSaving] = useState(false);
  const [gasPagePrompt, setGasPagePrompt] = useState<{ bill: ExtractedBill; pages: Blob[]; n: number } | null>(null);
  function onBillRead(bill: ExtractedBill, pages: Blob[]) {
    setBillMsg("");
    // Gas-only bills go straight through once the usage is there; electricity is
    // checked first. 7 Nov 2026: a gas front page (amount due, no MJ) asks for page 2.
    if (bill.fuel === "gas") {
      if (shouldAskForAnotherPage(bill) && pages.length > 0) {
        setGasPagePrompt({ bill, pages, n: (gasPagePrompt?.n ?? 0) + 1 });
        return;
      }
      setGasPagePrompt(null);
      void handleBill(bill);
      return;
    }
    setPendingBill((p) => ({ bill, pages, n: (p?.n ?? 0) + 1 }));
  }
  // Today in the member's own time zone (a UTC date is yesterday before 10 or 11am in Victoria).
  const [switchDate, setSwitchDate] = useState(() => localDay());
  const [switchBusy, setSwitchBusy] = useState(false);
  // Just arrived from checkout (/welcome sends ?welcome=1): say the free check came with them.
  const [justJoined, setJustJoined] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("welcome") !== "1") return;
    // First visit only: once seen, it doesn't come back on this device.
    let seen = false;
    try { seen = window.localStorage.getItem("utilo-welcomed") === "1"; window.localStorage.setItem("utilo-welcomed", "1"); } catch { /* ignore */ }
    const t = setTimeout(() => setJustJoined(!seen), 0);
    // Tidy the address bar so a refresh doesn't show it again.
    params.delete("welcome");
    const q = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${q ? `?${q}` : ""}${window.location.hash}`);
    return () => clearTimeout(t);
  }, []);
  // What a non-member told us in the free check, kept in this browser.
  const [localCheck, setLocalCheck] = useState<ProfileData | null>(null);
  // Bill checks from the free check in this browser (members' come from their record).
  const [localBillCheck, setLocalBillCheck] = useState<BillCheck | null>(null);
  const [latest, setLatest] = useState<LatestCheck | null>(null);
  const [localEv, setLocalEv] = useState(false);
  const [localPricing, setLocalPricing] = useState<{ planName: string | null; rates: CurrentRates | null; priceType: "fixed" | "variable" | null; fixedUntil: string | null } | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        try {
          const r = JSON.parse(window.localStorage.getItem("utilo.result.v1") ?? "null");
          if (r && typeof r.bestTotal === "number") setLatest(r as LatestCheck);
        } catch { /* none */ }
        try {
          const lp = JSON.parse(window.localStorage.getItem("utilo.pricing.v1") ?? "null");
          if (lp && typeof lp === "object") setLocalPricing(lp);
        } catch { /* none */ }
        const raw = window.localStorage.getItem("utilo.check.v1");
        if (!raw) return;
        const d = JSON.parse(raw);
        setLocalBillCheck(cleanBillCheck(d.billCheck));
        const profile = { ...DEFAULT_PROFILE, ...(d.profile ?? {}) };
        setLocalEv(profile.ev === true);
        const days = typeof d.days === "number" ? d.days : 91;
        // "average": they chose the average home, so leave usage empty and the
        // dashboard uses the average Victorian home (4,000 kWh a year).
        const avgHome = d.usageSource === "average";
        // A bill's kWh typed into the estimate scales it, the same as on the
        // check; with only a dollar total, the kWh that total stands for.
        let ownRates: CurrentRates | null = null;
        try { ownRates = d.ratesForm && typeof d.ratesForm === "object" ? ratesFromForm({ ...EMPTY_RATES_FORM, ...d.ratesForm }) : null; } catch { ownRates = null; }
        const fromDollars = d.distributor ? kwhFromBill({ billTotal: parseFloat(d.currentBillRaw), days, distributor: d.distributor, rates: ownRates }) ?? 0 : 0;
        const typedKwh = parseFloat(d.calKwhRaw);
        const calKwh = d.calFigure === "dollars" ? fromDollars : typedKwh > 0 ? typedKwh : fromDollars;
        const est =
          d.usageSource === "bill" || avgHome
            ? null
            : estimateWithBill(profile, days, calKwh > 0 && typeof d.calEndMonth === "number" ? { kwh: calKwh, endMonth: d.calEndMonth } : null);
        setLocalCheck({
          customer_name: d.customerName || null,
          address: d.address || null,
          suburb: d.suburb || null,
          postcode: d.postcode || null,
          distributor: d.distributor || null,
          nmi: null,
          current_retailer: d.currentRetailer || null,
          current_plan_name: null,
          tariff_type: null,
          usage_mode: est ? "detailed" : d.mode || null,
          billing_days: days,
          peak_kwh: avgHome ? null : est ? est.peak : d.mode === "detailed" ? d.peak ?? null : null,
          shoulder_kwh: avgHome ? null : est ? est.shoulder : d.mode === "detailed" ? d.shoulder ?? null : null,
          offpeak_kwh: avgHome ? null : est ? est.offpeak : d.mode === "detailed" ? d.offpeak ?? null : null,
          anytime_kwh: avgHome ? null : est ? 0 : d.mode === "simple" ? d.anytime ?? null : null,
          controlled_load_kwh: avgHome ? null : est ? est.cl : d.cl ?? null,
          has_solar: est ? profile.hasSolar : typeof d.hasSolar === "boolean" ? d.hasSolar : null,
          solar_export_kwh: est ? est.solarExportKwh : d.hasSolar && parseFloat(d.solarExportRaw) > 0 ? parseFloat(d.solarExportRaw) : null,
          baseline_retailer: (() => { try { return JSON.parse(window.localStorage.getItem("utilo.result.v1") ?? "null")?.bestRetailer ?? null; } catch { return null; } })(),
          baseline_plan_name: (() => { try { return JSON.parse(window.localStorage.getItem("utilo.result.v1") ?? "null")?.bestPlan ?? null; } catch { return null; } })(),
          home_profile: est ? profile : null,
          source: est ? "answers" : "bill",
        });
      } catch {
        /* nothing saved */
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const [subLoading, setSubLoading] = useState(false);
  const [subError, setSubError] = useState("");
  const [syncReason, setSyncReason] = useState("");
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalError, setPortalError] = useState("");

  const [episodes, setEpisodes] = useState<EpisodeRow[]>([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [checks, setChecks] = useState<SavedCheck[]>([]);

  useEffect(() => {
    if (!supabase) return;
    // 6 Nov 2026: a link from an email (…/account#bill-inbox) loses its #part through the sign-in
    // link, so keep it in this browser and put it back once they're in.
    const KEY = "utilo.afterLogin";
    const wanted = ["bill-inbox", "read-bill", "compare", "savings", "membership", "home", "market", "rewards"];
    const restore = () => {
      try {
        const h = window.sessionStorage.getItem(KEY);
        if (h) { window.sessionStorage.removeItem(KEY); if (!window.location.hash) { window.location.hash = h; } }
      } catch { /* ignore */ }
    };
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user?.email) {
        setUserEmail(data.session.user.email);
        setStage("signedIn");
        restore();
      } else {
        try { const h = window.location.hash.slice(1); if (wanted.includes(h)) window.sessionStorage.setItem(KEY, h); } catch { /* ignore */ }
        setStage("signedOut");
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user?.email) {
        setUserEmail(session.user.email);
        setStage("signedIn");
        restore();
      } else {
        setUserEmail(null);
        setSub(null);
        setStage("signedOut");
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (stage !== "signedIn" || !supabase) return;
    let cancelled = false;

    async function loadSubscription() {
      setSubLoading(true);
      setSubError("");
      const BASE_COLS =
          "plan, status, amount_cents, currency, current_period_end, created_at, distributor, baseline_retailer, baseline_plan_name, last_notified_retailer, last_notified_plan_name, billing_days, has_solar, solar_export_kwh, switched_at, switched_to, customer_name, address, suburb, postcode, nmi, current_retailer, current_plan_name, tariff_type, usage_mode, peak_kwh, shoulder_kwh, offpeak_kwh, anytime_kwh, controlled_load_kwh, home_profile, gas_zone, gas_billing_days, gas_mj, gas_reference_total, gas_current_plan_name, gas_best_retailer, gas_best_plan_name, gas_best_total, gas_updated_at, reference_total";
      const PRICING_COLS = ", current_rates, current_price_type, current_price_fixed_until, discount_ends_at";
      // Oct 2026 columns (schema.sql): loaded when the database has them.
      const NEW_COLS = ", demand_kw, gas_current_retailer, gas_rates";
      const pick = (cols: string) =>
        supabase!.from("subscribers").select(cols).order("created_at", { ascending: false }).limit(1).maybeSingle();
      // Dec 2026: segment (home or business) first; a database without it loads the rest.
      let { data, error } = await pick(BASE_COLS + PRICING_COLS + NEW_COLS + ", bill_check, segment, trial_ends_at");
      if (error && /column|schema cache/i.test(error.message ?? "")) ({ data, error } = await pick(BASE_COLS + PRICING_COLS + NEW_COLS + ", bill_check, segment"));
      if (error && /column|schema cache/i.test(error.message ?? "")) ({ data, error } = await pick(BASE_COLS + PRICING_COLS + NEW_COLS + ", bill_check"));
      // Database without the newest columns yet? Load everything else.
      if (error && /column|schema cache/i.test(error.message ?? "")) ({ data, error } = await pick(BASE_COLS + PRICING_COLS + ", bill_check"));
      if (error && /column|schema cache/i.test(error.message ?? "")) ({ data, error } = await pick(BASE_COLS + PRICING_COLS));
      if (error && /column|schema cache/i.test(error.message ?? "")) ({ data, error } = await pick(BASE_COLS));
      if (cancelled) return;
      if (error) {
        setSubError("Couldn't load your dashboard — please try refreshing.");
        setSubLoading(false);
        return;
      }
      let row = data as SubscriberSummary | null;
      // No membership on file? Ask the server to check Stripe for a paid
      // checkout and create it (covers a missed webhook), then reload once.
      if (!row || row.status !== "active") {
        const session = (await supabase!.auth.getSession()).data.session;
        const res = await fetch("/api/sync-membership", { method: "POST", headers: { authorization: `Bearer ${session?.access_token ?? ""}` } }).catch(() => null);
        const body = await res?.json().catch(() => null);
        if (!cancelled && body?.reason) setSyncReason(body.reason);
        if (!cancelled && !body?.ok && body?.message) setSyncReason(body.message);
        if (!cancelled && body?.created) {
          const again = await supabase!
            .from("subscribers")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (again.data) row = again.data as SubscriberSummary;
        }
      }
      if (cancelled) return;
      // One usage price is a single rate, even if the bill called it "peak".
      if (row) {
        const rates = normaliseRates(row.current_rates ?? null);
        // And one usage band on its own is single-rate use (a bill that called it all "peak").
        const lone = (row.peak_kwh ?? 0) > 0 && !row.shoulder_kwh && !row.offpeak_kwh && !row.anytime_kwh;
        row = lone
          ? { ...row, current_rates: rates, anytime_kwh: row.peak_kwh, peak_kwh: 0, usage_mode: "simple", tariff_type: row.tariff_type === "time_of_use" ? "single_rate" : row.tariff_type }
          : { ...row, current_rates: rates, tariff_type: isSingleRate(rates) && row.tariff_type === "time_of_use" ? "single_rate" : row.tariff_type };
      }
      // 8 Nov 2026: the gas yardstick from the bill's rates when they're on file.
      setSub(row ? withGasReference(row) : row);
      setSubLoading(false);
    }

    loadSubscription();
    return () => {
      cancelled = true;
    };
  }, [stage]);

  // Savings history is its own fetch (its own table), independent of
  // whether there's a current subscription — past savings still count even
  // if they've since canceled.
  useEffect(() => {
    if (stage !== "signedIn" || !supabase) return;
    let cancelled = false;

    async function loadEpisodes() {
      setEpisodesLoading(true);
      const { data, error } = await supabase!
        .from("savings_episodes")
        .select("started_at, ended_at, daily_rate, best_retailer, best_plan_name")
        .order("started_at", { ascending: true });
      if (cancelled) return;
      if (error) {
        // Fails quietly rather than showing customers a scary error — the
        // most likely cause is simply that the savings_episodes table/SQL
        // migration hasn't been run yet, which just means no history to show.
        console.error("Couldn't load savings history", error);
        setEpisodes([]);
      } else {
        setEpisodes((data ?? []) as EpisodeRow[]);
      }
      const { data: chk } = await supabase!
        .from("bill_checks")
        .select("month, billing_days, saving, source")
        .order("month", { ascending: true });
      if (!cancelled) {
        // One check per month: prefer a bill-based or manual check over the automatic one.
        const rank: Record<string, number> = { bill: 3, manual: 2, auto: 1 };
        const best = new Map<string, { c: SavedCheck; r: number }>();
        for (const row of (chk ?? []) as (SavedCheck & { source: string })[]) {
          const key = row.month.slice(0, 7);
          const r = rank[row.source] ?? 0;
          if (!best.has(key) || best.get(key)!.r < r) best.set(key, { c: row, r });
        }
        setChecks([...best.values()].map((v) => v.c));
      }
      setEpisodesLoading(false);
    }

    loadEpisodes();
    return () => {
      cancelled = true;
    };
  }, [stage]);

  // Only count savings from the day the member says they switched. Before
  // that, the figure is what they *would* have saved, and is labelled so.
  const switchedAt = sub?.switched_at ?? null;
  const countedEpisodes = useMemo(
    () =>
      switchedAt
        ? episodes
            .filter((ep) => !ep.ended_at || ep.ended_at > switchedAt)
            .map((ep) => (ep.started_at < switchedAt ? { ...ep, started_at: switchedAt } : ep))
        : episodes,
    [episodes, switchedAt],
  );
  const accumulated = useMemo(
    () =>
      accumulatedSavings(
        countedEpisodes.map((ep) => ({ startedAt: ep.started_at, endedAt: ep.ended_at, dailyRate: ep.daily_rate })),
      ),
    [countedEpisodes],
  );

  const thisMonth = new Date().toISOString().slice(0, 7);
  const doneThisMonth = checks.some((c) => c.month.startsWith(thisMonth));
  const months = useMemo(
    () =>
      mergeChecks(
        monthlySavings(
          episodes.map((ep) => ({ startedAt: ep.started_at, endedAt: ep.ended_at, dailyRate: ep.daily_rate })),
        ),
        checks,
      ),
    [episodes, checks],
  );

  // The exact plan row for "your tariff" below — looked up fresh from the
  // current rate card each render, so if a retailer has changed its rates
  // since this subscriber's last check, the breakdown reflects that rather
  // than a stale snapshot. Null means the plan name/retailer/network combo
  // we matched them to no longer appears (retired or renamed since).
  // Dec 2026: a small business member's plans are the business plans (loaded for them only).
  const isBiz = sub?.status === "active" && sub?.segment === "business";
  const bizPlans = useBusinessPlans(isBiz);
  const bizWait = isBiz && bizPlans === null;
  // 15 Dec 2026: on the free trial (nothing charged yet).
  // Compared by day (YYYY-MM-DD strings), so render stays pure: today's date is read once when the page loads.
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const onTrial = !!sub?.trial_ends_at && sub.trial_ends_at.slice(0, 10) > today;
  const tariffPlan = useMemo(() => {
    if (!sub?.baseline_retailer || !sub?.baseline_plan_name || !sub?.distributor) return null;
    return findPlanRow(sub.baseline_retailer, sub.baseline_plan_name, sub.distributor, isBiz ? bizPlans ?? [] : undefined);
  }, [sub, isBiz, bizPlans]);

  const [tab, setTab] = useState<Tab>("compare");
  const narrow = useNarrow();
  // Colour theme: the default, or ?theme=slate|mint|brand to preview another.
  const [themeId, setThemeId] = useState<DashThemeId>(DEFAULT_DASH_THEME);
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("theme");
    if (isDashTheme(t)) { const h = setTimeout(() => setThemeId(t), 0); return () => clearTimeout(h); }
  }, []);
  const scheme = useColorScheme();
  const themeMode = DASH_THEMES[themeId][scheme];
  // The page background behind the dashboard follows the theme too.
  useEffect(() => {
    if (stage !== "signedIn") return;
    const prev = document.body.style.background;
    document.body.style.background = themeMode.pageBg;
    document.body.style.backgroundAttachment = "fixed";
    return () => { document.body.style.background = prev; };
  }, [stage, themeMode]);
  // The bill's own period first (2 Nov 2026), so "You now" is the dollar figure on their bill. No bill: a month.
  const [period, setPeriod] = useState<Period>("bill");
  // Which fuel the dashboard shows. #gas in the address opens gas.
  const [fuelPicked, setFuel] = useState<"elec" | "gas">(() => (typeof window !== "undefined" && /^#gas/.test(window.location.hash) ? "gas" : "elec"));
  // A business member sees electricity only (business gas isn't compared yet).
  const fuel = isBiz ? "elec" : fuelPicked;
  const [showSwitchForm, setShowSwitchForm] = useState(false);
  // Deal end dates (discount / benefit period, fixed price), editable on the Savings tab.
  const [dealForm, setDealForm] = useState<{ discount: string; fixed: string } | null>(null);
  const [dealMsg, setDealMsg] = useState("");
  const [dealBusy, setDealBusy] = useState(false);

  async function saveDealDates() {
    if (!supabase || !dealForm) return;
    setDealBusy(true);
    setDealMsg("");
    const { data } = await supabase.auth.getSession();
    const res = await fetch("/api/deal-dates", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
      body: JSON.stringify({ discountEndsAt: dealForm.discount || null, fixedUntil: dealForm.fixed || null }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    setDealBusy(false);
    if (body?.ok) {
      setSub((p) => (p ? { ...p, discount_ends_at: body.discountEndsAt, current_price_fixed_until: body.fixedUntil, ...(body.fixedUntil ? { current_price_type: "fixed" } : {}) } : p));
      setDealForm(null);
      setDealMsg("Saved. We'll email you a month before.");
    } else {
      setDealMsg(body?.message ?? "Couldn't save that.");
    }
  }
  const isMember = !!sub && sub.status === "active";

  function changeTab(t: Tab) {
    setTab(t);
    try { window.history.replaceState(null, "", `#${t}`); } catch { /* ignore */ }
  }
  // Follow #hash links (header pill, "Upload your bill", emails) to a tab.
  useEffect(() => {
    const apply = () => {
      const h = window.location.hash.slice(1);
      const t = TAB_FROM_HASH[h];
      if (!t) return;
      setTab(t);
      const header = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
      // 5 Nov 2026: "Upload my gas bill" (#read-bill) goes straight to the upload box, not the top
      // of Savings; and the address drops back to #savings so the same button works a second time.
      if (h === "gas-bill") setFuel("gas");
      if (h === "read-bill" || h === "bill-inbox" || h === "gas-bill") {
        try { window.history.replaceState(null, "", h === "gas-bill" ? "#gas" : "#savings"); } catch { /* ignore */ }
        // Cards above it (bill chart, rewards) load a moment later and push it down, so keep
        // lining it up for about two seconds, or until the person scrolls themselves.
        let tries = 0;
        let stop = false;
        const quit = () => { stop = true; };
        window.addEventListener("touchstart", quit, { once: true, passive: true });
        window.addEventListener("wheel", quit, { once: true, passive: true });
        const toBox = () => {
          if (stop) return;
          const box = document.getElementById(h);
          if (box) {
            // Just below the sticky tab bar (which already sits under the header).
            const bar = document.getElementById("dash-tabs")?.getBoundingClientRect();
            const under = bar ? bar.bottom : header + 60;
            const want = box.getBoundingClientRect().top - under - 12;
            if (Math.abs(want) > 24) window.scrollTo({ top: want + window.scrollY, behavior: tries === 0 ? "smooth" : "auto" });
          }
          if (tries++ < 35) setTimeout(toBox, tries === 1 ? 450 : 120);
        };
        setTimeout(toBox, 50);
        return;
      }
      // The marker above the tab bar (the bar is sticky, so it can't be measured).
      const bar = document.getElementById("dash-tabs-mark");
      if (bar) window.scrollTo({ top: bar.getBoundingClientRect().top + window.scrollY - header - 8, behavior: "smooth" });
    };
    const first = setTimeout(apply, 0);
    window.addEventListener("hashchange", apply);
    return () => { clearTimeout(first); window.removeEventListener("hashchange", apply); };
    // Runs again once signed in: the boxes it scrolls to only exist on the member dashboard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  // One comparison input for the whole dashboard, so the verdict, the table
  // and the Savings tab always quote the same numbers.
  const cmpInput: ComparisonInput | null = useMemo(() => {
    // A business member's plans are still loading: nothing to compare yet.
    if (bizWait) return null;
    const seg = isBiz ? { segment: "business" as const, plans: bizPlans ?? undefined } : {};
    if (isMember && sub!.distributor && sub!.billing_days) {
      // Any stored reference_total is a real bill (typed, read or priced from
      // their rates); without one we compare against the default offer.
      const fromBill = (sub!.reference_total ?? 0) > 0;
      // Switched? Then "you now" is the plan they moved to, priced today, not
      // the old bill (which would keep telling them to switch).
      const days = sub!.billing_days;
      const moved = sub!.switched_at
        ? switchedPlanNow(sub!.switched_to, sub!.distributor, {
            days, peak: sub!.peak_kwh ?? 0, shoulder: sub!.shoulder_kwh ?? 0, offpeak: sub!.offpeak_kwh ?? 0, anytime: sub!.anytime_kwh ?? 0, cl: sub!.controlled_load_kwh ?? 0,
            solarExportKwh: sub!.has_solar ? sub!.solar_export_kwh ?? 0 : 0,
            demandKw: sub!.demand_kw ?? null,
          }, isBiz ? bizPlans ?? [] : undefined)
        : null;
      if (moved) {
        return {
          distributor: sub!.distributor as Distributor,
          days,
          peak: sub!.peak_kwh ?? 0, shoulder: sub!.shoulder_kwh ?? 0, offpeak: sub!.offpeak_kwh ?? 0, anytime: sub!.anytime_kwh ?? 0, cl: sub!.controlled_load_kwh ?? 0,
          solarExportKwh: sub!.has_solar ? sub!.solar_export_kwh ?? 0 : 0,
          demandKw: sub!.demand_kw ?? null,
          billTotal: moved.total,
          billIsPriced: true,
          currentRetailer: moved.retailer, currentPlanName: moved.plan,
          source: "bill",
          nmi: sub!.nmi,
          currentRates: moved.rates,
          currentPriceType: null,
          currentFixedUntil: null,
          ev: !isBiz && (sub!.home_profile as { ev?: unknown } | null)?.ev === true,
          ...seg,
        };
      }
      return {
        distributor: sub!.distributor as Distributor,
        days: sub!.billing_days,
        peak: sub!.peak_kwh ?? 0, shoulder: sub!.shoulder_kwh ?? 0, offpeak: sub!.offpeak_kwh ?? 0, anytime: sub!.anytime_kwh ?? 0, cl: sub!.controlled_load_kwh ?? 0,
        solarExportKwh: sub!.has_solar ? sub!.solar_export_kwh ?? 0 : 0,
        demandKw: sub!.demand_kw ?? null,
        billTotal: fromBill ? sub!.reference_total : null,
        currentRetailer: sub!.current_retailer, currentPlanName: sub!.current_plan_name,
        source: fromBill ? "bill" : "answers",
        nmi: sub!.nmi,
        currentRates: sub!.current_rates ?? null,
        // One pick everywhere (2 Nov 2026): the plan the emails last named.
        pick: { retailer: sub!.last_notified_retailer ?? sub!.baseline_retailer, plan: sub!.last_notified_plan_name ?? sub!.baseline_plan_name },
        currentPriceType: sub!.current_price_type === "fixed" || sub!.current_price_type === "variable" ? sub!.current_price_type : null,
        currentFixedUntil: sub!.current_price_fixed_until ?? null,
        ev: !isBiz && (sub!.home_profile as { ev?: unknown } | null)?.ev === true,
        ...seg,
      };
    }
    if (!isMember && localCheck && localCheck.distributor && localCheck.billing_days) {
      return {
        distributor: localCheck.distributor as Distributor,
        days: localCheck.billing_days,
        peak: localCheck.peak_kwh ?? 0, shoulder: localCheck.shoulder_kwh ?? 0, offpeak: localCheck.offpeak_kwh ?? 0, anytime: localCheck.anytime_kwh ?? 0, cl: localCheck.controlled_load_kwh ?? 0,
        solarExportKwh: localCheck.has_solar ? localCheck.solar_export_kwh ?? 0 : 0,
        billTotal: latest && latest.haveBill ? latest.bench : null,
        currentRetailer: localCheck.current_retailer, currentPlanName: localPricing?.planName ?? null,
        source: localCheck.source ?? "answers",
        currentRates: localPricing?.rates ?? null,
        currentPriceType: localPricing?.priceType ?? null,
        currentFixedUntil: localPricing?.fixedUntil ?? null,
        ev: localEv,
      };
    }
    return null;
  }, [isMember, sub, localCheck, latest, localPricing, localEv, isBiz, bizPlans, bizWait]);
  const summary = useMemo(() => (cmpInput ? summariseComparison(cmpInput) : null), [cmpInput]);
  const dashCheck = isMember ? cleanBillCheck(sub?.bill_check) : localBillCheck;
  const dashCheckFacts = useMemo(() => (cmpInput ? billCheckFacts(cmpInput) : null), [cmpInput]);
  const savedShown = useCountUp(accumulated.total);
  const firstName = ((isMember ? sub!.customer_name : localCheck?.customer_name) ?? "").trim().split(/\s+/)[0] || "";

  // "Edit details": open the check with this member's details already in it
  // (they may be on a new phone, with nothing saved on this device), then
  // "Update my dashboard" there saves the changes back.
  function editDetails() {
    if (isMember && sub) {
      let prev: Record<string, unknown> = {};
      try { prev = JSON.parse(window.localStorage.getItem("utilo.check.v1") ?? "{}") ?? {}; } catch { prev = {}; }
      const detailed = (sub.peak_kwh ?? 0) + (sub.shoulder_kwh ?? 0) + (sub.offpeak_kwh ?? 0) > 0;
      const pt = sub.current_price_type === "fixed" || sub.current_price_type === "variable" ? sub.current_price_type : "unsure";
      const next: Record<string, unknown> = {
        ...prev,
        distributor: sub.distributor, networkFrom: "manual", propertyType: isBiz ? "business" : "home", addressOk: true,
        postcode: sub.postcode ?? "", suburb: sub.suburb ?? "", address: sub.address ?? "", customerName: sub.customer_name ?? "", nmiRaw: sub.nmi ?? "",
        days: sub.billing_days ?? 91, usageSource: "bill", mode: detailed ? "detailed" : "simple",
        anytime: sub.anytime_kwh ?? 0, peak: sub.peak_kwh ?? 0, shoulder: sub.shoulder_kwh ?? 0, offpeak: sub.offpeak_kwh ?? 0,
        cl: sub.controlled_load_kwh ?? 0, showCl: (sub.controlled_load_kwh ?? 0) > 0,
        hasSolar: !!sub.has_solar, solarExportRaw: sub.solar_export_kwh ? String(sub.solar_export_kwh) : "",
        currentBillRaw: sub.reference_total ? String(sub.reference_total) : "", currentRetailer: sub.current_retailer ?? "",
        ratesForm: ratesToForm(sub.current_rates ?? null, { planName: sub.current_plan_name ?? "", priceType: pt, fixedUntil: sub.current_price_fixed_until ?? "", discountEnds: sub.discount_ends_at ?? "" }),
      };
      const hp = sub.home_profile as Record<string, unknown> | null;
      if (hp && hp.answered !== false) next.profile = hp;
      try { window.localStorage.setItem("utilo.check.v1", JSON.stringify(next)); } catch { /* storage off: the check starts empty */ }
    }
    router.push("/check?start=type");
  }

  // Gas works like electricity (2 Nov 2026): the same tabs, with an average
  // Victorian gas home standing in until a gas bill comes in.
  const gasMember: GasMember = (() => {
    const z = sub?.gas_zone && GAS_ZONES.includes(sub.gas_zone as GasZone) ? (sub.gas_zone as GasZone) : null;
    if (sub && z && (sub.gas_billing_days ?? 0) > 0 && (sub.gas_mj ?? 0) > 0) return sub;
    const guess = guessGasZoneFromPostcode(sub?.postcode ?? "");
    return {
      gas_zone: z ?? guess ?? "Australian Gas Networks",
      gas_billing_days: 91,
      gas_mj: TYPICAL_MJ_PER_DAY * 91,
      gas_reference_total: null,
      gas_current_plan_name: null,
      gas_current_retailer: null,
      gas_updated_at: null,
      baseline_retailer: sub?.baseline_retailer ?? null,
      estimate: true,
      zone_guessed: !z,
    };
  })();
  // Market and Rewards are tabs only on narrow screens (wide ones show them as side cards).
  // Market and Rewards follow home plans: not shown to a business member (Dec 2026).
  const marketTabs = narrow && !isBiz && (fuel === "elec" ? !!cmpInput : gasDataReady);
  const shownTab: Tab = !marketTabs && (tab === "market" || tab === "rewards") ? "compare" : tab;
  const tabs: TabDef<Tab>[] = [
    { id: "compare", label: "Compare", icon: "scale", hint: "All plans, ranked" },
    ...(marketTabs
      ? ([
          { id: "market", label: "Market", icon: "chart", hint: "What changed" },
          { id: "rewards", label: "Rewards", icon: "gift", hint: "Credits and perks" },
        ] as TabDef<Tab>[])
      : []),
    isBiz
      ? { id: "home", label: narrow ? "Business" : "My business", icon: "store", hint: "Address and usage" }
      : { id: "home", label: narrow ? "Home" : "My home", icon: "home", hint: "Address and usage" },
    { id: "savings", label: "Savings", icon: "dollar", hint: "What you've saved", dot: isMember && !doneThisMonth },
    { id: "membership", label: isMember ? PLUS_SHORT : `Get ${PLUS_SHORT}`, icon: "bolt", hint: isMember ? "Plan and billing" : "Unlock everything" },
  ];

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function handleSendLink(e?: FormEvent) {
    e?.preventDefault();
    if (!supabase) return;
    setSending(true);
    setLoginError("");
    setNotMember(false);
    // Our own branded sign-in email first; Supabase's generic one only if that's not set up.
    const ours = await fetch("/api/login-link", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: loginEmail }) }).catch(() => null);
    if (ours && ours.status === 400) {
      setSending(false);
      setLoginError("Please check the email address and try again.");
      return;
    }
    if (ours && ours.ok) {
      const body = await ours.json().catch(() => null);
      if (body && body.member === false) {
        setSending(false);
        setNotMember(true);
        return;
      }
    }
    if (!ours || !ours.ok) {
      const { error } = await supabase.auth.signInWithOtp({
        email: loginEmail,
        options: { emailRedirectTo: `${window.location.origin}/account` },
      });
      if (error) {
        setSending(false);
        setLoginError("Couldn't send that link — please check the email and try again.");
        return;
      }
    }
    setSending(false);
    setLinkSent(true);
    setCooldown(30);
  }

  async function handleLogout() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSub(null);
    setEpisodes([]);
    setLinkSent(false);
    setLoginEmail("");
  }

  async function confirmSwitch(switched: boolean) {
    if (!supabase) return;
    setSwitchBusy(true);
    const { data } = await supabase.auth.getSession();
    const res = await fetch("/api/confirm-switch", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
      body: JSON.stringify({ switched, date: switchDate }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    setSwitchBusy(false);
    if (body?.ok) setSub((p) => (p ? { ...p, switched_at: body.switched_at, switched_to: body.switched_to } : p));
  }

  // 5 Nov 2026: "Do you have a concession card?" saved with the membership, so forwarded bills can check it too.
  async function saveConcessionCard(v: boolean) {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    await fetch("/api/member-settings", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
      body: JSON.stringify({ concessionCard: v }),
    }).catch(() => null);
  }

  // 5 Nov 2026: what the bill check found, added to the member's running total (once per bill).
  const foundKey = dashCheck?.checkedAt ?? null;
  const saveMoneyFound = useCallback(async (f: { perYear: number; oneOff: number; ids: string[] }) => {
    if (!supabase || !foundKey) return;
    const { data } = await supabase.auth.getSession();
    await fetch("/api/member-settings", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
      body: JSON.stringify({ moneyFound: { key: foundKey, ...f } }),
    }).catch(() => null);
  }, [foundKey]);

  async function handleBill(bill: ExtractedBill) {
    setBillSaving(true);
    setBillMsg("Working out your best plan…");
    const { data } = await supabase!.auth.getSession();
    const res = await fetch("/api/apply-bill", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
      body: JSON.stringify(bill),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (body?.ok) {
      const estNote = bill.usageEstimated ? " Your retailer estimated this read; we'll re-price it when an actual read comes in." : "";
      setBillMsg(
        body.fuel === "gas"
          ? body.retailer ? `Best gas match: ${body.retailer} — ${body.plan}.${estNote} Opening your gas bill…` : `${body.message ?? "Gas details saved."}${estNote} Reloading…`
          : `Best match: ${body.retailer} — ${body.plan}${body.gas?.retailer ? `; gas: ${body.gas.retailer}` : ""}.${estNote} Reloading your dashboard…`,
      );
      // 7 Nov 2026: a gas bill lands on the gas Home tab, at "Your bill in plain English".
      // (replaceState, not location.hash: a hashchange would be handled now, before the reload.)
      if (body.fuel === "gas") { try { window.history.replaceState(null, "", "#gas-bill"); } catch { /* ignore */ } }
      setTimeout(() => window.location.reload(), 1500);
    } else {
      setBillMsg(body?.message || "We couldn't use that bill.");
      setBillSaving(false);
    }
  }

  async function handleManageBilling() {
    if (!supabase) return;
    setPortalLoading(true);
    setPortalError("");
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      setPortalError("Please log in again.");
      setPortalLoading(false);
      return;
    }
    try {
      const res = await fetch("/api/create-portal-session", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await res.json().catch(() => ({ ok: false, message: "Something went wrong." }));
      if (!body.ok) {
        setPortalError(body.message || "Couldn't open billing management.");
        setPortalLoading(false);
        return;
      }
      window.location.assign(body.url);
    } catch {
      setPortalError("Something went wrong — please try again.");
      setPortalLoading(false);
    }
  }


  // "Your plan now", gas, the cheapest match's rates and energy tips: a side
  // column on wide screens, and inside the "My home" tab on phones.
  const TARIFF_NAMES: Record<string, string> = { single_rate: "Single rate", time_of_use: "Time of use", demand: "Demand", flexible: "Flexible" };
  const planBase: ProfileData | null = isMember ? (sub as unknown as ProfileData) : localCheck;
  const planData: PlanAsideData | null = planBase
    ? (() => {
        const days = planBase.billing_days ?? 0;
        const kwh = (planBase.peak_kwh ?? 0) + (planBase.shoulder_kwh ?? 0) + (planBase.offpeak_kwh ?? 0) + (planBase.anytime_kwh ?? 0) + (planBase.controlled_load_kwh ?? 0);
        return {
          retailer: planBase.current_retailer,
          planName: isMember ? sub!.current_plan_name : localPricing?.planName ?? planBase.current_plan_name,
          priceType: isMember ? sub!.current_price_type ?? null : localPricing?.priceType ?? null,
          fixedUntil: isMember ? sub!.current_price_fixed_until ?? null : localPricing?.fixedUntil ?? null,
          discountEnds: isMember ? sub!.discount_ends_at ?? null : null,
          distributor: planBase.distributor,
          nmi: planBase.nmi,
          address: [planBase.address, planBase.suburb, planBase.postcode].filter(Boolean).join(", ") || null,
          tariff: isSingleRate(isMember ? sub!.current_rates : localPricing?.rates)
            ? "Single rate"
            : planBase.tariff_type
            ? TARIFF_NAMES[planBase.tariff_type] ?? planBase.tariff_type
            : planBase.usage_mode === "detailed" ? "Time of use" : planBase.usage_mode === "simple" ? "Single rate" : null,
          kwhPerDay: days > 0 && kwh > 0 ? kwh / days : null,
          hasSolar: planBase.has_solar,
          rates: isMember ? sub!.current_rates ?? null : localPricing?.rates ?? null,
          source: isMember ? (sub!.nmi || sub!.current_plan_name ? "bill" : "answers") : planBase.source ?? null,
        };
      })()
    : null;
  // The plan to compare rates against: today's cheapest (as in the verdict), else the last match.
  const rateDist = isMember ? sub?.distributor ?? null : localCheck?.distributor ?? null;
  const bestRow = (summary && rateDist ? findPlanRow(summary.bestRetailer, summary.bestPlan, rateDist, isBiz ? bizPlans ?? [] : undefined) : null) ?? tariffPlan;
  // Free users don't see the cheapest plan's name (members do).
  const bestForRates = bestRow ? { plan: bestRow, label: isMember || FREE_SHOWS_NAMES ? bestRow[0] : "Cheapest plan", hideName: !isMember && !FREE_SHOWS_NAMES } : null;
  // The member's own day shape: their kWh a day, solar export, EV, and the
  // pattern their answers point to.
  const myShape = useMemo(() => {
    if (!sub || !sub.billing_days) return null;
    const days = sub.billing_days;
    const kwh = (sub.peak_kwh ?? 0) + (sub.shoulder_kwh ?? 0) + (sub.offpeak_kwh ?? 0) + (sub.anytime_kwh ?? 0) + (sub.controlled_load_kwh ?? 0);
    if (!(kwh > 0) || !(days > 0)) return null;
    const hp = (sub.home_profile ?? null) as (Partial<HomeProfile> & { answered?: boolean }) | null;
    const answered = !!hp && hp.answered !== false && typeof hp.daytimeHome === "string";
    return {
      shape: shapeForProfile(answered ? (hp as HomeProfile) : null),
      dailyKwh: kwh / days,
      exportPerDay: sub.has_solar && sub.solar_export_kwh ? sub.solar_export_kwh / days : 0,
      evOvernight: !!hp && hp.ev === true && hp.evCharging !== "anytime",
      fromAnswers: answered,
    };
  }, [sub]);

  // Their home answers, when they've given them (the seasonal forecast,
  // "homes like yours" and the what-if seasons need them).
  const homeProfile = useMemo<HomeProfile | null>(() => {
    const hp = (sub?.home_profile ?? null) as (Partial<HomeProfile> & { answered?: boolean }) | null;
    if (!hp || hp.answered === false || typeof hp.daytimeHome !== "string") return null;
    return { ...DEFAULT_PROFILE, ...hp } as HomeProfile;
  }, [sub]);
  // "Add the date" on the countdown: open the dates form on the Savings tab.
  function editDealDates() {
    changeTab("savings");
    setDealForm({ discount: sub?.discount_ends_at ?? "", fixed: sub?.current_price_fixed_until ?? "" });
    setTimeout(() => document.getElementById("deal-dates")?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
  }

  // 14 Nov 2026 (Phil): Compare keeps the side column short: your plan and the market.
  // The midday plan, year ahead, price-rise watch and homes like yours sit beside My home and Savings.
  const sideCardList = (withPlan: boolean, compareOnly = false) => (
    <>
      {fuel === "gas" && <GasAside member={gasMember} />}
      {/* 14 Nov 2026: on Compare, gas keeps just the market card beside it, like electricity (the year-ahead card sits with My home). */}
      {fuel === "gas" && (compareOnly ? (!marketTabs && <GasCards member={gasMember} only="marketCard" />) : marketTabs ? <GasCards member={gasMember} only="forecast" /> : <GasCards member={gasMember} noRewards={shownTab === "savings"} />)}
      {withPlan && fuel === "elec" && planData && <PlanAside d={planData} uploadHref={isMember ? "#read-bill" : "/check"} best={bestForRates} onEdit={editDetails} />}
      {fuel === "elec" && !compareOnly && cmpInput && myShape && !isBiz && <MiddayCard input={cmpInput} shape={myShape.shape} evOvernight={myShape.evOvernight} profile={homeProfile} member={isMember} />}
      {fuel === "elec" && !compareOnly && cmpInput && !isBiz && <ForecastCard input={cmpInput} profile={homeProfile} member={isMember} />}
      {fuel === "elec" && !compareOnly && isMember && <CountdownCard input={cmpInput} discountEndsAt={sub!.discount_ends_at ?? null} fixedUntil={sub!.current_price_fixed_until ?? null} onEdit={editDealDates} />}
      {fuel === "elec" && cmpInput && !marketTabs && !isBiz && <MemberMarket input={cmpInput} member={isMember} compact noRewards={shownTab === "savings"} />}
      {fuel === "elec" && !compareOnly && cmpInput && homeProfile && !isBiz && <LikeYoursCard input={cmpInput} profile={homeProfile} />}
          {isBiz ? (
            // Dec 2026: business gas isn't compared yet.
            <div className={styles.panelCard}>
              <div className={styles.panelTitle}>Business gas</div>
              <p className={styles.panelText}>Business gas plans are coming. For now your membership checks your business electricity every morning.</p>
            </div>
          ) : (
            <div className={styles.panelCard}>
              <div className={styles.panelTitle}>Gas</div>
              {isMember && sub!.gas_zone && sub!.gas_mj ? (
                <>
                  <p className={styles.panelText}>
                    {sub!.gas_zone} · {Math.round(sub!.gas_mj).toLocaleString("en-AU")} MJ over {sub!.gas_billing_days ?? "?"} days
                    {sub!.gas_current_plan_name ? ` · now on "${sub!.gas_current_plan_name}"` : ""}
                  </p>
                  {(() => {
                    // The morning re-check stores the cheapest gas plan; until it has run, price it here.
                    const z = sub!.gas_zone as GasZone;
                    const live = !sub!.gas_best_retailer && GAS_ZONES.includes(z) && (sub!.gas_billing_days ?? 0) > 0 ? bestGasPlan(z, { days: sub!.gas_billing_days!, mj: sub!.gas_mj! }, sub!.gas_current_retailer ?? null) : undefined;
                    const best = sub!.gas_best_retailer && sub!.gas_best_total !== null
                      ? { retailer: sub!.gas_best_retailer, plan: sub!.gas_best_plan_name, total: sub!.gas_best_total }
                      : live ? { retailer: live.plan[0], plan: live.plan[2], total: live.total } : null;
                    return best ? (
                    <>
                      <p className={styles.panelText}>
                        Cheapest gas match: <strong>{best.retailer} — {best.plan}</strong> at {fmtDollars(best.total)} for the period
                        {sub!.gas_reference_total !== null && sub!.gas_reference_total - best.total > 1
                          ? `, about ${fmtDollars(sub!.gas_reference_total - best.total)} less than your bill.`
                          : "."}
                      </p>
                      <p className={styles.panelText}>
                        {best.retailer === sub!.baseline_retailer
                          ? `Same retailer as your best electricity plan, so ask ${best.retailer} about a dual-fuel discount.`
                          : "A different retailer from your best electricity plan. That's fine: gas and electricity can be with different companies. If you'd rather keep one, check whether a dual-fuel discount beats the gap."}
                      </p>
                    </>
                  ) : (
                    <p className={styles.panelText}>Your gas details are saved. The comparison switches on with our next gas price pull.</p>
                  );
                  })()}
                </>
              ) : (
                <p className={styles.panelText}>
                  No gas bill yet. {isMember ? <>Upload one in <a href="#read-bill">Savings</a> (a dual-fuel bill works too) or </> : null}
                  <Link href="/gas">run the free gas check</Link>.
                </p>
              )}
            </div>
          )}
      <TipCarousel />
    </>
  );
  const sideCards = sideCardList(true, shownTab === "compare");

  return (
    <>
      {stage === "signedIn" ? (
        <DashHeader
          email={userEmail ?? ""}
          name={firstName}
          isMember={isMember}
          onPlan={() => { changeTab("membership"); document.getElementById("dash-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
          onHome={() => { changeTab("home"); document.getElementById("dash-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
          onLogout={handleLogout}
        />
      ) : (
        <SiteHeader active="account" />
      )}
      <div className={styles.wrap}>
        <div
          className={`${styles.card} ${stage === "signedIn" ? styles.cardDash : ""}`}
          style={stage === "signedIn" ? (themeMode.vars as React.CSSProperties) : undefined}
        >
          {stage !== "signedIn" && <h1>Utilo Plus member login</h1>}

          {!supabaseConfigured && <p className={styles.note}>Accounts aren&apos;t switched on yet — check back soon.</p>}

          {supabaseConfigured && stage === "loading" && <p className={styles.note}>Loading…</p>}

          {supabaseConfigured && stage === "signedOut" && (
            <>
              <p className={styles.lede}>
                Enter the email you joined with and we&apos;ll send a sign-in link. No password. Not a member yet? <Link href="/pricing">See Utilo Plus</Link>.
              </p>
              {linkSent ? (
                <div className={styles.inbox}>
                  <div className={styles.inboxIcon} aria-hidden="true"><Icon name="mail" size={28} /></div>
                  <h2>Check your inbox</h2>
                  <p>
                    If <strong>{loginEmail}</strong> is a member, an email from Utilo (&ldquo;Your Utilo sign-in link&rdquo;) is on its way. Open it on this device and you&apos;re in.
                  </p>
                  <div className={styles.inboxBtns}>
                    <a className={styles.btnPrimary} href="https://mail.google.com" target="_blank" rel="noopener noreferrer">Open Gmail</a>
                    <a className={styles.btnGhost} href="https://outlook.live.com/mail" target="_blank" rel="noopener noreferrer">Open Outlook</a>
                  </div>
                  <p className={styles.note}>Nothing there? Check spam or promotions.</p>
                  <button type="button" className={styles.linkBtn} disabled={sending || cooldown > 0} onClick={() => handleSendLink()}>
                    {sending ? "Sending…" : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend the link"}
                  </button>
                  <button type="button" className={styles.linkBtn} onClick={() => setLinkSent(false)}>Use a different email</button>
                </div>
              ) : (
                <form className={styles.form} onSubmit={handleSendLink}>
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                  />
                  <button type="submit" className={styles.btnPrimary} disabled={sending}>
                    {sending ? "Sending…" : "Send me a login link"}
                  </button>
                </form>
              )}
              {loginError && <p className={styles.error}>{loginError}</p>}
              {notMember && !linkSent && (
                <div className={styles.notMember}>
                  <strong>No membership under {loginEmail}.</strong>
                  <p>Check the spelling, or try the email you paid with. Not a member yet? <Link href="/pricing">See Utilo Plus</Link>, or <Link href="/check">run a free check</Link>.</p>
                  <p className={styles.notMemberFine}>Nothing has been sent to this address.</p>
                </div>
              )}
            </>
          )}

          {supabaseConfigured && stage === "signedIn" && (
            <>
              <div className={styles.dashHead}>
                <div>
                  <h1 className={styles.dashTitle}>{firstName ? `Hi ${firstName}` : "My Dashboard"}</h1>
                  <p className={styles.signedInAs}>{isMember ? `${plusNameFor(isBiz ? "business" : "home")} · we check your plan every morning` : "Free account"}</p>
                </div>
              </div>

              {subLoading && <p className={styles.note}>Loading your plan…</p>}
              {subError && <p className={styles.error}>{subError}</p>}
              {justJoined && isMember && (
                <div className={styles.welcomeNote} role="status">
                  <Icon name="check" size={18} />
                  <span>
                    <b>Welcome aboard.</b> {dashCheck ? "Your bill came with you" : "Your free check came with you"}, and we re-check it every morning.
                  </span>
                  <button type="button" className={`${styles.linkBtn} ${styles.dismissX}`} onClick={() => setJustJoined(false)} aria-label="Dismiss">×</button>
                </div>
              )}

              {!subLoading && !isMember && syncReason && (
                <div className={styles.syncNote}>
                  <b>Already paid?</b> {syncReason}
                  <button type="button" className={styles.linkBtn} onClick={() => window.location.reload()}>Check again</button>
                </div>
              )}

              <div className={styles.dashGrid}>
              <div className={styles.dashMain}>
              {/* Always on top: are you on the cheapest plan? */}
              {!subLoading && sub && <InstallBanner />}

              {!subLoading && (
                <DashTabs tabs={tabs} active={shownTab} onChange={changeTab} below={shownTab === "membership" || isBiz ? null :
                  /* 8 Nov 2026: the fuel switch sits under the section tabs (Phil: sections first, then fuel). */
                  <div className={gd.fuelSwitch} role="tablist" aria-label="Fuel">
                  <button type="button" role="tab" aria-selected={fuel === "elec"} className={fuel === "elec" ? gd.fuelOn : gd.fuelBtn} onClick={() => { setFuel("elec"); try { window.history.replaceState(null, "", "#"); } catch { /* ignore */ } }}>
                    <span className={`${gd.fuelIcon} ${gd.fuelElec}`}><Icon name="bolt" size={18} /></span>
                    <span className={gd.fuelText}>Electricity<span className={gd.fuelSub}>{cmpInput ? (cmpInput.currentRetailer ?? "your plan") : "no bill yet"}</span></span>
                  </button>
                  <button type="button" role="tab" aria-selected={fuel === "gas"} className={fuel === "gas" ? gd.fuelOn : gd.fuelBtn} onClick={() => { setFuel("gas"); try { window.history.replaceState(null, "", "#gas"); } catch { /* ignore */ } }}>
                    <span className={`${gd.fuelIcon} ${gd.fuelGas}`}><Icon name="flame" size={18} /></span>
                    <span className={gd.fuelText}>Gas<span className={gd.fuelSub}>{sub?.gas_zone && sub?.gas_mj ? (sub.gas_current_retailer ?? sub.gas_zone) : "no gas bill yet"}</span></span>
                  </button>
                </div>
                }>
                  {shownTab === "compare" && fuel === "gas" && (
                    <GasDashboard member={gasMember} isMember={isMember} period={period} onPeriod={setPeriod} />
                  )}
                  {shownTab === "compare" && fuel === "elec" && (
                    cmpInput ? (
                      <>
                        {/* The verdict sits under the tabs, at the top of Compare (1 Nov 2026). */}
                        <VerdictCard input={cmpInput} member={isMember} period={period} onPeriod={setPeriod} />
                        {isMember && <EmailResultsButton />}
                        <CompareSection input={cmpInput} member={isMember} period={period} chartPalette={themeMode.chart} profile={homeProfile} />
                      </>
                    ) : bizWait ? (
                <section className={styles.emptyVerdict}>
                  <span className={styles.stateLabel}>Small business</span>
                  <h2>Loading business plans…</h2>
                </section>
                    ) : (
                <section className={styles.emptyVerdict}>
                  <span className={styles.stateLabel}>Are you on the cheapest plan?</span>
                  <h2>{isMember ? "Upload a bill and we'll tell you." : "Run the free check and your answer lands here."}</h2>
                  <p>It takes about two minutes. We compare the published plans of {RETAILER_COUNT} retailers on your network against your usage.</p>
                  {isMember ? (
                    <a href="#read-bill" className={styles.btnPrimary}>Upload a bill</a>
                  ) : (
                    <Link href="/check" className={styles.btnPrimary}>Run a free check</Link>
                  )}
                </section>
                    )
                  )}

                  {shownTab === "market" && fuel === "elec" && cmpInput && <MemberMarket input={cmpInput} member={isMember} only="market" />}
                  {shownTab === "rewards" && fuel === "elec" && cmpInput && <div className={styles.tabTop}><MemberMarket input={cmpInput} member={isMember} only="rewards" /></div>}
                  {shownTab === "market" && fuel === "gas" && <GasCards member={gasMember} only="market" />}
                  {shownTab === "rewards" && fuel === "gas" && <div className={styles.tabTop}><GasCards member={gasMember} only="rewards" /></div>}

                  {shownTab === "home" && (
                    <>
                      {/* Your bill in plain English, first (2 Nov 2026). The bill check moved to the foot of the tab. */}
                      {fuel === "elec" && cmpInput && !cmpInput.billIsPriced && (
                        <BillExplainer f={{ retailer: cmpInput.currentRetailer, planName: cmpInput.currentPlanName, days: cmpInput.days, anytime: cmpInput.anytime, peak: cmpInput.peak, shoulder: cmpInput.shoulder, offpeak: cmpInput.offpeak, cl: cmpInput.cl, solarExportKwh: cmpInput.solarExportKwh, rates: cmpInput.currentRates ?? null, total: cmpInput.billTotal, distributor: cmpInput.distributor }} uploadHref={isMember ? "#read-bill" : "/check"} member={isMember} plans={cmpInput.plans} />
                      )}
                      {fuel === "gas" ? (
                        // Gas (2 Nov 2026): gas details and gas use only, never the power bill's NMI, tariff or solar.
                        <GasHome member={gasMember} name={sub?.customer_name ?? null} address={[sub?.address, sub?.suburb, sub?.postcode].filter(Boolean).join(", ") || null} uploadHref={isMember ? "#read-bill" : "/gas"} />
                      ) : isMember ? (
                        <>
                          <ProfilePanels d={{ ...sub!, source: sub!.nmi || sub!.current_plan_name ? "bill" : "answers" }} hideUsage={fuel === "elec" && !!myShape && !!cmpInput && !isBiz} />
                          {fuel === "elec" && cmpInput && !isBiz && (
                            <MovingCard
                              input={cmpInput}
                              member
                              onMoved={(f) => setSub((cur) => (cur ? { ...cur, postcode: f.postcode, suburb: f.suburb, address: f.address, distributor: f.distributor, nmi: null, ...(f.gas_zone ? { gas_zone: f.gas_zone } : {}) } as typeof cur : cur))}
                            />
                          )}
                        </>
                      ) : localCheck ? (
                        <>
                          <ProfilePanels d={localCheck} />
                          {fuel === "elec" && cmpInput && <MovingCard input={cmpInput} member={false} />}
                        </>
                      ) : (
                        <div className={styles.panelCard}>
                          <div className={styles.panelTitle}>Your home</div>
                          <p className={styles.panelText}>Your address, network, NMI, tariff and usage show here after your first check.</p>
                          <Link href="/check" className={styles.btnPrimary}>Run a free check</Link>
                        </div>
                      )}

                                            {/* Usage (2 Nov 2026): "Through a day" card on top, "Year ahead" card below. */}
                      {fuel === "elec" && myShape && cmpInput && !isBiz && (
                        <UsageCard input={cmpInput} profile={homeProfile} shape={myShape.shape} exportPerDay={myShape.exportPerDay} evOvernight={myShape.evOvernight} fromAnswers={myShape.fromAnswers} place={sub?.suburb ?? null} />
                      )}

                      {/* 6 Nov 2026: Your solar sits below "Through a day". */}
                      {fuel === "elec" && isMember && !isBiz && (
                        <SolarCard
                            distributor={sub!.distributor}
                            billingDays={sub!.billing_days}
                            exportKwh={sub!.solar_export_kwh}
                            fitDollars={sub!.current_rates?.solarFit ?? null}
                            onSaved={(next) =>
                              setSub((cur) => (cur ? { ...cur, has_solar: next.has_solar, solar_export_kwh: next.solar_export_kwh, current_rates: (next.current_rates as unknown as CurrentRates | null) ?? cur.current_rates } : cur))
                            }
                          />
                      )}

                      {fuel === "elec" && dashCheck && dashCheckFacts && (
                        <div className={styles.billCheckWrap}>
                          <BillCheckCard
                            check={dashCheck}
                            retailer={cmpInput?.currentRetailer ?? ""}
                            facts={dashCheckFacts}
                            title="We checked your latest bill"
                            fix={{
                              member: isMember,
                              joinHref: "#membership",
                              name: sub?.customer_name ?? null,
                              address: [sub?.address, sub?.suburb, sub?.postcode].filter(Boolean).join(", ") || null,
                              nmi: sub?.nmi ?? null,
                              billTotal: cmpInput?.billTotal ?? null,
                              days: cmpInput?.days ?? null,
                              onCard: isMember ? (v) => void saveConcessionCard(v) : undefined,
                              onFound: isMember && dashCheck?.checkedAt ? saveMoneyFound : undefined,
                            }}
                          />
                        </div>
                      )}

                      <div className={styles.sideInTab}>{sideCardList(false)}</div>
                    </>
                  )}

                  {shownTab === "savings" && (
                    isMember ? (
                      <>
                        {/* 6 Nov 2026: on the gas side, the next move is about gas. */}
                        {fuel === "gas" && (() => {
                          const z = sub!.gas_zone as GasZone | null;
                          const gDays = sub!.gas_billing_days ?? 0;
                          const gMj = sub!.gas_mj ?? 0;
                          if (!z || !GAS_ZONES.includes(z) || !(gDays > 0) || !(gMj > 0)) {
                            return (
                              <section className={`${styles.stateCard} ${styles.stateAct} ${styles.stateGas}`}>
                                <span className={styles.stateLabel}>Your next gas move</span>
                                <h2 className={styles.stateHead}>Add your gas bill and we&apos;ll check your gas plan too.</h2>
                                <p className={styles.stateSub}>Snap it or upload the PDF. We re-check every gas plan on your network every morning, the same as electricity.</p>
                                <div className={styles.stateActions}><a href="#read-bill" className={styles.btnPrimary}>Upload my gas bill</a></div>
                              </section>
                            );
                          }
                          const best = gasDataReady ? bestGasPlan(z, { days: gDays, mj: gMj }, sub!.gas_current_retailer ?? null) : undefined;
                          const bill = sub!.gas_reference_total;
                          const saveYear = best && bill !== null ? Math.round(((bill - best.total) * 365) / gDays) : null;
                          const act = saveYear !== null && saveYear >= WORTH_SWITCHING_PER_YEAR && best;
                          return (
                            <section className={`${styles.stateCard} ${act ? styles.stateAct : styles.stateGood} ${styles.stateGas}`}>
                              <span className={styles.stateLabel}>Your next gas move</span>
                              {act ? (
                                <>
                                  <h2 className={styles.stateHead}>Move your gas to {best.plan[0]}&apos;s {best.plan[2]} and save about <span className={styles.stateAmt}>{fmtDollars(saveYear)}</span> a year</h2>
                                  <p className={styles.stateSub}>Priced on your last gas bill: {Math.round(gMj).toLocaleString("en-AU")} MJ over {gDays} days on {z}.</p>
                                  <div className={styles.stateActions}>
                                    {RETAILER_LINKS[best.plan[0]] && <a href={RETAILER_LINKS[best.plan[0]]} data-plan={best.plan[2]} target="_blank" rel="noopener noreferrer" className={styles.btnPrimary}>{`Go to ${best.plan[0]} →`}</a>}
                                    <button type="button" className={styles.btnGhost} onClick={() => changeTab("compare")}>See every gas plan</button>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <h2 className={styles.stateHead}>Nothing to do on gas. You&apos;re on a good deal.</h2>
                                  <p className={styles.stateSub}>
                                    {best && bill !== null && saveYear !== null && saveYear <= 0
                                      ? `Your last gas bill (${fmtDollars(bill)}) was less than the cheapest plan we found (${fmtDollars(best.total)} for the same ${gDays} days).`
                                      : saveYear !== null && saveYear > 0
                                        ? `The cheapest plan would save only about ${fmtDollars(saveYear)} a year, under your alert amount.`
                                        : "We'll compare it as soon as today's gas prices are in."}{" "}
                                    We re-check gas every morning and email you only if something beats it by more than your alert amount.
                                  </p>
                                </>
                              )}
                            </section>
                          );
                        })()}
                        {/* One card that changes with where you are: not switched, switched, or on a good deal. */}
                        {fuel !== "gas" && <section className={`${styles.stateCard} ${switchedAt || summary?.verdict === "good" ? styles.stateGood : summary?.severe ? styles.stateSevere : styles.stateAct}`}>
                          {switchedAt ? (
                            <>
                              <span className={styles.stateLabel}>Saved since you switched to {sub!.switched_to ?? sub!.baseline_retailer}</span>
                              <div className={styles.stateBig}>{episodesLoading ? "…" : fmtDollars(savedShown)}</div>
                              <p className={styles.stateSub}>Since {fmtDate(switchedAt)} · estimate, based on your usage and today&apos;s prices</p>
                              {!episodesLoading && accumulated.total > 0 && <FunEquivalents dollars={accumulated.total} suffix="so far" />}
                              <p className={styles.stateFine}>{PRICE_CHANGE_CLAUSE} We won&apos;t suggest another move in the first two months unless it&apos;s a big one.</p>
                              <button type="button" className={styles.linkBtn} disabled={switchBusy} onClick={() => confirmSwitch(false)}>
                                That&apos;s wrong, I haven&apos;t switched
                              </button>
                            </>
                          ) : summary && summary.verdict !== "good" && summary.savingYear > 0 ? (
                            <>
                              <span className={styles.stateLabel}>
                                Your next move
                                {summary.sameRetailer && <span className={styles.sameBubble}>{summary.samePlanName ? "Same retailer · today's rates" : "Same retailer · new plan"}</span>}
                              </span>
                              <h2 className={styles.stateHead}>
                                {summary.sameRetailer ? (
                                  <>Ask {summary.bestRetailer} {summary.samePlanName ? `for today's ${summary.bestPlan} rates` : `to move you to ${summary.bestPlan}`} and save about <span className={styles.stateAmt}>{fmtWhole(summary.savingYear)}</span> a year</>
                                ) : (
                                  <>Switch to {summary.bestRetailer} and save about <span className={styles.stateAmt}>{fmtWhole(summary.savingYear)}</span> a year</>
                                )}
                              </h2>
                              <p className={styles.stateSub}>
                                Same figure as the top of your dashboard: {summary.bestPlan}, priced against {summary.haveBill ? "your last bill" : "the default offer"}.
                                {!episodesLoading && accumulated.total >= 1 && accumulated.sinceDate && (
                                  <> Since we first spotted it on {fmtDate(accumulated.sinceDate)}, staying put has cost you about <b>{fmtDollars(accumulated.total)}</b>.</>
                                )}
                              </p>
                              <div className={styles.stateActions}>
                                {RETAILER_LINKS[summary.bestRetailer] && (
                                  <a href={RETAILER_LINKS[summary.bestRetailer]} data-plan={summary.bestPlan ?? undefined} data-network={rateDist ?? undefined} data-same={summary.sameRetailer ? "1" : undefined} target="_blank" rel="noopener noreferrer" className={styles.btnPrimary}>{summary.sameRetailer ? `Change plan with ${summary.bestRetailer} →` : `Go to ${summary.bestRetailer} →`}</a>
                                )}
                                {!showSwitchForm && (
                                  <button type="button" className={styles.btnGhost} onClick={() => setShowSwitchForm(true)}>{summary.sameRetailer ? "I've changed plan" : "I've switched"}</button>
                                )}
                                <SwitchReminder retailer={summary.bestRetailer} plan={summary.bestPlan} savingYear={summary.savingYear} link={RETAILER_LINKS[summary.bestRetailer]} nmi={sub!.nmi} dark same={!!summary.sameRetailer} />
                              </div>
                              {showSwitchForm && (
                                <div className={styles.switchRow}>
                                  <label>
                                    Switched on{" "}
                                    <input type="date" value={switchDate} max={localDay()} onChange={(e) => setSwitchDate(e.target.value)} />
                                  </label>
                                  <button type="button" className={styles.btnPrimary} disabled={switchBusy} onClick={() => confirmSwitch(true)}>
                                    {switchBusy ? "Saving…" : "Save"}
                                  </button>
                                  <button type="button" className={styles.linkBtn} onClick={() => setShowSwitchForm(false)}>Cancel</button>
                                </div>
                              )}
                              {summary.sameRetailer && (
                                <details className={styles.sameFold}>
                                  <summary>No need to change retailer <span>how</span></summary>
                                  <p>You&apos;re already with {summary.bestRetailer}, so it&apos;s the same company and the same account. Ask them to move you{summary.samePlanName ? " onto today's rates" : ` to ${summary.bestPlan}`}: usually a quick call or a few taps in their app.</p>
                                </details>
                              )}
                              <p className={styles.stateFine}>We only count savings from the day you actually switch.</p>
                            </>
                          ) : (
                            <>
                              <span className={styles.stateLabel}>Your next move</span>
                              <h2 className={styles.stateHead}>Nothing to do. You&apos;re on a good deal.</h2>
                              <p className={styles.stateSub}>We re-check every morning and email you only if something beats your plan by more than your alert amount ($50 a year unless you change it on the Plus tab).</p>
                            </>
                          )}
                        </section>}
                        {/* Google review ask, once they've switched (2 Nov 2026). */}
                        {/* 7 Nov 2026: the gas side shows gas things only; the review ask, money found and the
                            electricity dates stay on the electricity side. */}
                        {fuel !== "gas" && <ReviewCard switched={!!switchedAt} />}
                        {/* Bills and savings by month, straight under "Your next move" (2 Nov 2026). */}
                        {/* 5 Nov 2026: the running total of money found on their bills. */}
                        {fuel !== "gas" && <MoneyFoundCard priceYear={(sub?.amount_cents ? (sub.plan === "monthly" ? sub.amount_cents * 12 : sub.plan === "quarterly" ? sub.amount_cents * 4 : sub.plan === "half_yearly" ? sub.amount_cents * 2 : sub.amount_cents) / 100 : null)} />}
                        <BillTracker key={fuel} initialFuel={fuel === "gas" ? "gas" : "electricity"} gasAccount={!!sub?.gas_zone} />

                        {/* 6 Nov 2026: savings by month follow the electricity switch, so electricity side only. */}
                        {fuel !== "gas" && <section className={styles.panelCard}>
                          <div className={styles.panelTitle}>Savings by month</div>
                          {!episodesLoading && months.length === 0 ? (
                            <p className={styles.panelText}>Your monthly savings will show here.</p>
                          ) : (
                            <div data-noswipe><SavingsChart months={months} palette={themeMode.savings} /></div>
                          )}
                          {months.some((m) => m.partial) && <div className={styles.chartNote}>Faded column = month in progress</div>}
                          {months.length > 0 && (
                            <div className={styles.chartNote}>
                              {switchedAt ? "Months with a saved check use it. Others are estimates." : "Before you switch, these show what switching would have saved."}
                            </div>
                          )}
                        </section>}

                        {/* Discounts and rewards on their network (1 Nov 2026): money on the table, next to their saving. */}
                        {fuel === "elec" && cmpInput && <MemberMarket input={cmpInput} member={isMember} only="rewardsCard" />}
                        {fuel === "gas" && <GasCards member={gasMember} only="rewardsCard" />}


                        {fuel !== "gas" && <section className={styles.panelCard} id="deal-dates">
                          <div className={styles.panelTitleRow}>
                            <div className={styles.panelTitle}>Price changes we&apos;re watching for you</div>
                            {!dealForm && (
                              <button type="button" className={styles.btnGhost} onClick={() => setDealForm({ discount: sub!.discount_ends_at ?? "", fixed: sub!.current_price_fixed_until ?? "" })}>
                                Add or edit dates
                              </button>
                            )}
                          </div>
                          <p className={styles.panelText}>These are the moments people end up paying more. We email you a month before each one.</p>
                          <ul className={styles.watchList}>
                            {[
                              { label: "Your discount or benefit period ends", date: sub!.discount_ends_at ?? null, empty: "Not set. Many plans are only cheap for the first year." },
                              { label: "Your fixed price ends", date: sub!.current_price_fixed_until ?? null, empty: "Not set (most plans are variable)." },
                              { label: "Yearly price changes in Victoria", date: nextJulyFirst(), empty: "" },
                            ].map((w) => (
                              <li key={w.label}>
                                <span className={styles.watchLabel}>{w.label}</span>
                                {w.date ? (
                                  <span className={styles.watchDate}>
                                    {fmtDate(w.date)} <em className={daysUntil(w.date) <= 30 ? styles.chipDue : styles.chipDone}>{daysUntil(w.date) < 0 ? "passed" : `in ${daysUntil(w.date)} days`}</em>
                                  </span>
                                ) : (
                                  <span className={styles.watchEmpty}>{w.empty}</span>
                                )}
                              </li>
                            ))}
                          </ul>
                          {dealForm && (
                            <div className={styles.switchRow}>
                              <label>
                                Discount ends <input type="date" value={dealForm.discount} onChange={(e) => setDealForm((f) => (f ? { ...f, discount: e.target.value } : f))} />
                              </label>
                              <label>
                                Fixed price ends <input type="date" value={dealForm.fixed} onChange={(e) => setDealForm((f) => (f ? { ...f, fixed: e.target.value } : f))} />
                              </label>
                              <button type="button" className={styles.btnPrimary} disabled={dealBusy} onClick={saveDealDates}>{dealBusy ? "Saving…" : "Save"}</button>
                              <button type="button" className={styles.linkBtn} onClick={() => setDealForm(null)}>Cancel</button>
                            </div>
                          )}
                          {dealMsg && <p className={styles.panelText}><b>{dealMsg}</b></p>}
                          <p className={styles.stateFine}>Not sure of the dates? They&apos;re usually on your welcome pack or in your retailer&apos;s app. A new bill read fills them in when they&apos;re printed.</p>
                        </section>}

                        <section className={styles.panelCard} id="read-bill">
                          <div className={styles.panelTitleRow}>
                            <div className={styles.panelTitle}>{fuel === "gas" ? "Upload a newer gas bill" : "This month\u2019s bill check"}</div>
                            {fuel !== "gas" && <span className={doneThisMonth ? styles.chipDone : styles.chipDue}>{doneThisMonth ? "✓ Done" : "Due"}</span>}
                          </div>
                          <p className={styles.panelText}>
                            {fuel === "gas"
                              ? "Snap or upload your latest gas bill (the page with the MJ and the days). We'll update your gas numbers and recheck every gas plan."
                              : doneThisMonth
                              ? "We'll check again next month. Got a newer bill? Upload it and we'll recheck straight away."
                              : "Snap or upload your latest bill (electricity, gas or dual fuel). We'll update your numbers and recheck every plan."}
                          </p>
                          {billMsg && <p className={styles.panelText}><b>{billMsg}</b></p>}
                          {pendingBill && fuel === "gas" ? (
                            <p className={styles.panelText}>An electricity bill is waiting for your check on the <button type="button" className={styles.linkBtn} onClick={() => setFuel("elec")}>Electricity side</button>.</p>
                          ) : pendingBill ? (
                            <BillReview
                              key={pendingBill.n}
                              bill={pendingBill.bill}
                              pages={pendingBill.pages}
                              onReread={onBillRead}
                              onSave={(b) => void handleBill(b)}
                              onCancel={() => { setPendingBill(null); setBillMsg(""); }}
                              saving={billSaving}
                            />
                          ) : gasPagePrompt ? (
                            <div key={gasPagePrompt.n}>
                              <BillPagePrompt bill={gasPagePrompt.bill} pages={gasPagePrompt.pages} onApply={onBillRead} typeItIn={<>Or <button type="button" className={styles.linkBtn} onClick={() => { setGasPagePrompt(null); void handleBill(gasPagePrompt.bill); }}>save what we found</button> and add the usage from your next bill.</>} />
                              <p className={styles.panelText}><button type="button" className={styles.linkBtn} onClick={() => setGasPagePrompt(null)}>Start again</button></p>
                            </div>
                          ) : (
                            <BillPhotoUpload onApply={onBillRead} />
                          )}
                        </section>

                        {/* 5 Nov 2026: forward bills by email instead of uploading. */}
                        <BillInbox onSave={(b) => void handleBill(b)} onReread={onBillRead} saving={billSaving} />

                      </>
                    ) : (
                      <div className={styles.panelCard}>
                        <div className={styles.panelTitle}>Track what you save</div>
                        <p className={styles.panelText}>
                          Plus members get a bill read every month, a running tally of what they&apos;ve saved since switching, and an email only when a move is worth it.
                        </p>
                        <div className={styles.stateActions}>
                          <button type="button" className={styles.btnPrimary} onClick={() => changeTab("membership")}>See {PLUS_NAME}</button>
                          <Link href="/check" className={styles.btnGhost}>Run another free check</Link>
                        </div>
                      </div>
                    )
                  )}

                  {shownTab === "membership" && (
                    <>
                      {isMember ? (
                        <>
                          <ValueTally sub={sub!} saved={switchedAt ? accumulated.total : 0} switched={!!switchedAt} />
                          <WorkingForYou sub={sub!} />
                          <section className={`${styles.panelCard} ${styles.planCardPlus}`}>
                            <div className={styles.panelTitleRow}>
                              <div className={styles.plusHead}>
                                <span className={`${styles.plusIcon} ${styles.plusIconAmber}`} aria-hidden="true"><Icon name="bolt" size={18} /></span>
                                <div>
                                <div className={styles.panelTitle}>{plusNameFor(isBiz ? "business" : "home")} · {findPlan(sub!.plan)?.name ?? sub!.plan}</div>
                                <div className={styles.planMeta}>
                                  {sub!.amount_cents !== null ? fmtPrice(sub!.amount_cents) : "—"}
                                  {" · "}
                                  <span className={styles.statusActive}>{statusLabel(sub!.status)}</span>
                                  {onTrial
                                    ? <> · Free trial until {fmtDate(sub!.trial_ends_at!)}</>
                                    : sub!.current_period_end && <> · Renews {fmtDate(sub!.current_period_end)}</>}
                                </div>
                                </div>
                              </div>
                              <button type="button" className={styles.btnGhost} onClick={handleManageBilling} disabled={portalLoading}>
                                {portalLoading ? "Opening…" : "Manage billing"}
                              </button>
                            </div>
                            {portalError && <p className={styles.error}>{portalError}</p>}
                            <ul className={styles.perks}>
                              <li>Every plan re-priced against yours every morning</li>
                              <li>A bill read and saved check every month</li>
                              <li>An email only when switching is worth it (you choose how much, below)</li>
                            </ul>
                            {/* 14 Nov 2026: how to cancel, in plain view (the plan-switch box no longer shows for yearly members). */}
                            <p className={styles.panelText} style={{ margin: "10px 0 0", fontSize: 13 }}>
                              {onTrial
                                ? <>Nothing is charged until {fmtDate(sub!.trial_ends_at!)}, then {sub!.amount_cents !== null ? fmtPrice(sub!.amount_cents) : "the yearly price"} a year. To cancel before then and pay nothing, tap Manage billing.{" "}</>
                                : <>To cancel, tap Manage billing. Your membership keeps running to the end of the period you&apos;ve paid for.{" "}</>}
                              <Link href="/cancellation-policy">Cancellation Policy</Link>
                            </p>
                          </section>
                          <MemberSettings />
                          <UpgradePlans currentPlan={sub!.plan} currentAmount={sub!.amount_cents} onChanged={(planId, cents) => setSub((p) => (p ? { ...p, plan: planId, amount_cents: cents } : p))} />
                        </>
                      ) : (
                        <>
                          {sub && (
                            <section className={styles.panelCard}>
                              <div className={styles.panelTitle}>{PLUS_NAME} · {findPlan(sub.plan)?.name ?? sub.plan}</div>
                              <div className={styles.planMeta}><span className={styles.statusOther}>{statusLabel(sub.status)}</span></div>
                              <button type="button" className={styles.btnGhost} onClick={handleManageBilling} disabled={portalLoading}>
                                {portalLoading ? "Opening…" : "Manage billing"}
                              </button>
                            </section>
                          )}
                          <PlanBand
                            id="join"
                            title="Stop paying the loyalty tax."
                            intro={<>We watch your power and gas every day, from your own bill, for {perWeekWords()}.</>}
                            cards={<JoinDirect cancelPath="/account" />}
                          />
                        </>
                      )}
                      <details className={styles.quietDetails}>
                        <summary>Privacy and your data</summary>
                        <DeleteDataCard isMember={isMember} />
                      </details>
                    </>
                  )}
                </DashTabs>
              )}
              {!subLoading && <Disclosures />}
              </div>
              {!subLoading && <aside className={styles.dashSide} aria-label="Your plan and tips">{sideCards}</aside>}
              </div>

            </>
          )}

          {stage !== "signedIn" && <div className={styles.footerLinks}>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/cancellation-policy">Cancellation Policy</Link> · <Link href="/terms">Terms</Link>
            <Link href="/default-offer">About the VDO</Link>
          </div>}
        </div>
      </div>
    </>
  );
}

/** Days from today until an ISO date (negative if passed). */
function daysUntil(iso: string): number {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86_400_000);
}

/** The next 1 July: when Victorian retailers usually change prices. */
function nextJulyFirst(): string {
  const now = new Date();
  const y = now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
  return `${y}-07-01`;
}

/** What membership has cost so far (from the plan and start date). */
function paidSoFar(sub: SubscriberSummary): number {
  const plan = findPlan(sub.plan);
  const cents = sub.amount_cents ?? plan?.priceCents ?? 0;
  if (!plan || plan.mode === "payment" || !plan.intervalCount) return cents / 100;
  const start = new Date(sub.created_at);
  const now = new Date();
  const months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth()) - (now.getDate() < start.getDate() ? 1 : 0);
  const periods = Math.max(0, Math.floor(months / plan.intervalCount)) + 1;
  return (periods * cents) / 100;
}

/** "Saved vs paid": the membership's value, in the customer's own numbers. */
function ValueTally({ sub, saved, switched }: { sub: SubscriberSummary; saved: number; switched: boolean }) {
  const paid = paidSoFar(sub);
  const ahead = saved - paid;
  const max = Math.max(saved, paid, 1);
  const money = (n: number) => "$" + Math.round(n).toLocaleString("en-AU");
  return (
    <section className={`${styles.panelCard} ${styles.tallyCard}`}>
      <div className={styles.plusHead}>
        <span className={styles.plusIcon} aria-hidden="true"><Icon name="chart" size={18} /></span>
        <div className={styles.panelTitle}>Utilo Plus so far</div>
      </div>
      <div className={styles.tally}>
        <div className={styles.tallyRow}>
          <span>Saved by switching</span>
          <span className={styles.tallyTrack}><span className={styles.tallySaved} style={{ width: `${(saved / max) * 100}%` }} /></span>
          <b>{money(saved)}</b>
        </div>
        <div className={styles.tallyRow}>
          <span>Utilo Plus paid</span>
          <span className={styles.tallyTrack}><span className={styles.tallyPaid} style={{ width: `${(paid / max) * 100}%` }} /></span>
          <b>{money(paid)}</b>
        </div>
      </div>
      <p className={styles.panelText}>
        {!switched
          ? "Savings start counting the day you switch. Tell us the date on the Savings tab once you've moved."
          : ahead >= 0
            ? `You're about ${money(ahead)} ahead after paying for Utilo Plus.`
            : `Not ahead yet: savings build up month by month after you switch.`}{" "}
        Savings are estimates from your usage and today&apos;s prices.
      </p>
    </section>
  );
}

/** What membership has been doing: new offers and price changes on their network since they joined, all checked. */
function WorkingForYou({ sub }: { sub: SubscriberSummary }) {
  if (!sub.distributor) return null;
  const a = marketActivity({ network: sub.distributor, since: sub.created_at });
  if (!a.ready || a.newOffers + a.priceChanges === 0) return null;
  return (
    <section className={`${styles.panelCard} ${styles.workCard}`}>
      <div className={styles.plusHead}>
        <span className={`${styles.plusIcon} ${styles.plusIconTeal}`} aria-hidden="true"><Icon name="refresh" size={18} /></span>
        <div className={styles.panelTitle}>Working for you</div>
      </div>
      <div className={styles.workStats}>
        {a.newOffers > 0 && <span className={styles.workStat}><b>{a.newOffers.toLocaleString("en-AU")}</b> new {a.newOffers === 1 ? "offer" : "offers"}</span>}
        {a.priceChanges > 0 && <span className={`${styles.workStat} ${styles.workStatBlue}`}><b>{a.priceChanges.toLocaleString("en-AU")}</b> updated</span>}
        <span className={`${styles.workStat} ${styles.workStatAmber}`}><Icon name="check" size={14} /> all re-priced for you</span>
      </div>
      <p className={styles.panelText}>
        Since you joined on {fmtDate(sub.created_at)}, retailers have made <b>{activityWords(a)}</b> on the {sub.distributor} network. We&apos;ve
        re-priced every one against your home, so you don&apos;t have to keep up.
      </p>
    </section>
  );
}
