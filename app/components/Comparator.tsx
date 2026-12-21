"use client";

import OfferDate from "./OfferDate";
import NoCalls from "./NoCalls";
import RepeatNudge from "./RepeatNudge";
import { promiseLine } from "@/lib/disclosures";
import Icon from "./Icon";
import PriceAddsUp from "./PriceAddsUp";
import { sameRetailer } from "@/lib/sameRetailer";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import {
  DISTRIBUTORS,
  Distributor,
  PLAN_DATA_DATE,
  PLANS,
  RETAILER_COUNT,
  fmtRateCents,
  fmtRatePerDay,
  isEvFriendly,
  planRateRows,
  billDetail,
  rankPlans,
  topOpen,
  totalWithSolarFit,
  VDO,
  fuelOf,
  type PlanRow,
} from "@/lib/plans";
import { BUSINESS_AVG_KWH, BUSINESS_PEAK_SHARE, SMALL_BUSINESS_MAX_KWH, businessAverageUsage, vdoBillFor } from "@/lib/segment";
import { useBusinessPlans } from "@/lib/useBusinessPlans";
import { adEvent } from "@/lib/adPixels";
import { billAtUsage, kwhFromBill, reconcileBill } from "@/lib/billReconcile";
import { periodScale } from "@/lib/periods";
import { describeOffer } from "@/lib/planExtras";
import OfferTerms, { OfferChips } from "./OfferTerms";
import { guessDistributorFromPostcode } from "@/lib/postcodeNetwork";
import { SMALL_CUSTOMER_KWH_PER_YEAR, addressHint, checkNmi, type PropertyType } from "@/lib/meterCheck";
import { checkLocality, suburbsIn, type Localities } from "@/lib/localityCheck";
import NotifyMe from "./NotifyMe";
import s1 from "./step1.module.css";
import s2 from "./step2.module.css";
import uc from "./usagechooser.module.css";
import ph from "./plushook.module.css";
import hp from "./heropick.module.css";
import {
  DEFAULT_PROFILE,
  AVERAGE_ANNUAL_KWH,
  averageUsage,
  bandsForTariff,
  usageIsIncomplete,
  estimateUsage,
  forecastFromBill,
  scaleEstimate,
  normaliseProfile,
  panelsToKw,
  vdoBillForUsage,
  type HomeProfile,
} from "@/lib/profileUsage";
import type { ExtractedBill } from "@/lib/billExtraction";
import { RETAILER_LINKS } from "@/lib/retailerLinks";
import { periodBreakdown } from "@/lib/savings";
import BillPhotoUpload, { FREE_EMAIL_KEY } from "./BillPhotoUpload";
import EmailGate from "./EmailGate";
import PricingSection, { type SubscribeProfile } from "./PricingSection";
import SaveCheck from "./SaveCheck";
import HowWeWorkedItOut from "./HowWeWorkedItOut";
import MemberLock from "./MemberLock";
import InfoTip from "./InfoTip";
import PlanViewToggle from "./PlanViewToggle";
import BillExplainer from "./BillExplainer";
import EstimatePanel, { BillKwhCard, EstimateStrip, thisMonth, type BillFigure } from "./EstimatePanel";
import { cheapestPerRetailer } from "@/lib/onePerRetailer";
import r from "./results.module.css";
import RatesCompare from "./RatesCompare";
import RetailerLogo from "./RetailerLogo";
import Disclosures from "./Disclosures";
import { samePlanName } from "@/lib/planVersion";
import BillCheckCard from "./BillCheckCard";
import { billCheckFromBill, cleanBillCheck, forStorage, type BillCheck } from "@/lib/billCheck";
import { useMember } from "@/lib/useMember";
import StateWaitlist from "./StateWaitlist";
import YourRates from "./YourRates";
import w from "./wizard.module.css";
import snap from "./snap.module.css";
import { EMPTY_RATES_FORM, costFromRates, ratesFromForm, ratesToForm, type RatesForm } from "@/lib/currentRates";
import { BROAD_COVERAGE, FREE_SHOWS_NAMES, PRICE_CHANGE_CLAUSE, WORTH_SWITCHING_PER_YEAR } from "@/lib/dataPolicy";

const RETAILERS = Array.from(new Set(PLANS.map((p) => p[0]))).sort();
/** The highest solar feed-in any plan pays on a network ($ a kWh), and whose it is. */
function bestFitOn(distributor: string): { rate: number; retailer: string } | null {
  let best: { rate: number; retailer: string } | null = null;
  for (const p of PLANS) if (p[1] === distributor && p[10] !== null && p[10] > (best?.rate ?? 0)) best = { rate: p[10], retailer: p[0] };
  return best;
}
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import SiteHeader from "./SiteHeader";
import SourceBanner from "./SourceBanner";
import BillPagePrompt from "./BillPagePrompt";
import { shouldAskForAnotherPage, gasChargesForComparison } from "@/lib/billExtraction";
import { track } from "@/lib/track";
import styles from "./Comparator.module.css";
import { marketActivity } from "@/lib/marketActivity";
import CountUp from "./CountUp";
import LockedPreviews from "./LockedPreviews";
import { BUSINESS_PLUS_NAME, yearlyPrice } from "@/lib/pricingPlans";
import { GUARANTEE_LIVE, GUARANTEE_LINE } from "@/lib/guarantee";
import SiteFooter from "./SiteFooter";

const PLAN_COUNT = PLANS.length;
const NO_PLANS: readonly PlanRow[] = [];
/** "$45 a year, 87c a week", from the price list, for the offer beside the saving (20 Dec 2026). */
// 21 Dec 2026: a home sees the home price, a business the business price.
const HOME_YEAR_LINE = yearlyPrice("home").yearLine;
const BUSINESS_YEAR_LINE = yearlyPrice("business").yearLine;

function fmtCurrency(n: number): string {
  return "$" + n.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
const PRICE_AGE_DAYS = Math.floor((Date.now() - new Date(PLAN_DATA_DATE + "T00:00:00").getTime()) / 86_400_000);
const PRICES_STALE = PRICE_AGE_DAYS > 60;

function fmtUpdated(): string {
  return new Date(PLAN_DATA_DATE + "T00:00:00").toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
// The actual c/kWh and $/day rates behind a plan's total — kept hidden
// behind a click so the default view stays a single easy number, per Phil's
// "simple, not just numbers and details" steer, but available for anyone
// who wants to see exactly what they'd be charged. planRateRows() itself
// lives in lib/plans.ts so the account portal's "your tariff" card can
// render the same breakdown for a subscriber's matched plan.
/** Plan names as retailers publish them can be messy ("…RateWith CL) Powercor"). Tidy for display only. */
function tidyPlanName(p: PlanRow): string {
  let n = p[2].replace(/\s+/g, " ").replace(/\(electricity\)/gi, "").replace(/RateWith/g, "Rate With").trim();
  const nets = [p[1], p[1] === "Citipower" ? "CitiPower" : "", p[1] === "AusNet Services" ? "AusNet" : ""].filter(Boolean);
  for (const net of nets) n = n.replace(new RegExp(`[\\s\\-–]*${net}\\s*$`, "i"), "");
  return n.replace(/[\s\-–]+$/, "").trim() || p[2];
}

function RateBreakdown({ plan, solarExportKwh = 0 }: { plan: PlanRow; solarExportKwh?: number }) {
  return (
    <div className={styles.rateBreakdown}>
      {planRateRows(plan, solarExportKwh).map((r) => (
        <div className={styles.rateRow} key={r.label}>
          <span className={styles.rateLabel}>{r.label}</span>
          <span className={styles.rateValue}>{r.value}</span>
        </div>
      ))}
    </div>
  );
}

// Small per-step marks for the wizard — same consistent-stroke icon style as
// the homepage's "how it works" icons, so the /check journey reads as the
// same product rather than a plain multi-field form.
function IconHome() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 11.5 12 4l8 7.5" />
      <path d="M6 10v9a1 1 0 0 0 1 1h3v-6h4v6h3a1 1 0 0 0 1-1v-9" />
    </svg>
  );
}
function IconPeople() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <circle cx="17.5" cy="9" r="2.4" />
      <path d="M16.5 14.2c2.6.3 4.5 2.5 4.5 5.3" />
    </svg>
  );
}
function Choice<T extends string | number | boolean>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className={styles.choiceRow}>
      {options.map((o) => (
        <button
          type="button"
          key={String(o.value)}
          className={`${styles.choiceBtn} ${o.value === value ? styles.choiceBtnActive : ""}`}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
function IconGauge() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 15a8 8 0 1 1 16 0" />
      <path d="M12 15l4-4.5" />
      <path d="M4 15h.01M20 15h.01M12 15h.01" />
    </svg>
  );
}

type Mode = "simple" | "detailed";
type LeadStatus = "idle" | "saving" | "saved" | "notSent" | "error";
type Stage = "input" | "results";
type InputStep = 1 | 2 | 3;
// bill: their bill's numbers · estimate: from their answers about the home ·
// average: the average Victorian home (4,000 kWh a year) when there's nothing to go on.
type UsageSource = "estimate" | "bill" | "average";
const INPUT_STEPS: InputStep[] = [1, 2, 3];
const INPUT_STEP_LABELS: Record<InputStep, string> = {
  1: "Where you live",
  2: "Your home",
  3: "Your bill",
};

function nextInputStep(s: InputStep): InputStep {
  return s < 3 ? ((s + 1) as InputStep) : 3;
}
function prevInputStep(s: InputStep): InputStep {
  return s > 1 ? ((s - 1) as InputStep) : 1;
}

function scrollToTop() {
  if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
}

export default function Comparator() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("input");
  const [inputStep, setInputStep] = useState<InputStep>(1);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  // "Not sure" how many solar panels: a typical home system is used.
  const [solarGuess, setSolarGuess] = useState(false);
  // The plan list shows each retailer's cheapest plan unless they ask for all.
  const [allPlans, setAllPlans] = useState(false);
  // The plan list opens with the top 6, then 10 more, then all (1 Nov 2026).
  const [rowCount, setRowCount] = useState(6);
  // Plan list filters, top right of the list: offer type and tariff type.
  const [offerFilter, setOfferFilter] = useState<"all" | "MARKET" | "STANDING">("all");
  const [tariffFilter, setTariffFilter] = useState<"all" | "single" | "tou">("all");
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [suburb, setSuburb] = useState("");
  const [postcode, setPostcode] = useState("");
  // Where the network came from: the meter number, the bill, the postcode, or the customer's own pick.
  const [networkFrom, setNetworkFrom] = useState<"nmi" | "bill" | "postcode" | "manual" | null>(null);
  const [showNetworkPicker, setShowNetworkPicker] = useState(false);
  const [nmiRaw, setNmiRaw] = useState("");
  // Utilo compares home plans only; embedded networks and businesses are flagged.
  const [propertyType, setPropertyType] = useState<PropertyType>("home");
  // The customer has answered the note about their address ("it's my home").
  const [addressHintOff, setAddressHintOff] = useState(false);
  // Victorian postcodes and their suburbs (loaded on demand), to catch a postcode that doesn't match.
  const [localities, setLocalities] = useState<Localities | null>(null);
  // A postcode typed on the home page (2 Nov 2026): filled in, and its step skipped once it resolves.
  const [pcFromHome, setPcFromHome] = useState(false);
  const pendingPc = useRef<string | null>(null);
  const [suburbNotListed, setSuburbNotListed] = useState(false);
  // A bill read that looks like a business, embedded network or large site.
  const [billFlag, setBillFlag] = useState<"business" | "embedded" | "large" | null>(null);
  // What we noticed on the bill itself: estimated read, debt, concession, the retailer's own best offer message.
  const [billCheck, setBillCheck] = useState<BillCheck | null>(null);
  const [distributor, setDistributor] = useState<Distributor>("Citipower");
  const [days, setDays] = useState(91);
  const [mode, setMode] = useState<Mode>("simple");
  // Starts empty: a pre-filled figure would quietly become someone's "usage".
  const [anytime, setAnytime] = useState(0);
  const [peak, setPeak] = useState(0);
  const [shoulder, setShoulder] = useState(0);
  const [offpeak, setOffpeak] = useState(0);
  const [showCl, setShowCl] = useState(false);
  const [cl, setCl] = useState(0);
  const [profile, setProfile] = useState<HomeProfile>(DEFAULT_PROFILE);
  const [usageSource, setUsageSource] = useState<UsageSource>("bill");
  const [hasSolar, setHasSolar] = useState(false);
  const [solarExportRaw, setSolarExportRaw] = useState("");
  // Max demand in kW off a demand-tariff bill; null for everyone else.
  const [demandKw, setDemandKw] = useState<number | null>(null);
  const [currentBillRaw, setCurrentBillRaw] = useState("");
  // The amount due as printed, when it isn't this bill's own charges (an earlier balance carried over). Shown, never saved.
  const [billDue, setBillDue] = useState<number | null>(null);
  // No-bill path: a bill's kWh (and the month it ended) to forecast the year from.
  const [calKwhRaw, setCalKwhRaw] = useState("");
  // One-page questions (/check?start=questions): which option is open, and a kWh set aside.
  const [questionsPage, setQuestionsPage] = useState(false);
  const [billRowOpen, setBillRowOpen] = useState(false);
  const [savedKwhRaw, setSavedKwhRaw] = useState("");
  // The one-page questions shown one step at a time (1 Nov 2026): where you
  // live, how to work out usage, about your home, extras, your estimate.
  const [qp, setQp] = useState<1 | 2 | 3 | 4 | 5>(2); // 2 Nov 2026: the questions come first, the postcode last
  const [qDir, setQDir] = useState<"fwd" | "back">("fwd");
  // Dec 2026: a small business with no bill. "average" is 20,000 kWh a year; "typed" is their own
  // yearly kWh (and peak share, 70% unless they change it).
  const [bizPick, setBizPick] = useState<"average" | "typed">("average");
  const [bizKwhRaw, setBizKwhRaw] = useState("");
  const [bizPeakRaw, setBizPeakRaw] = useState(String(Math.round(BUSINESS_PEAK_SHARE * 100)));
  const [bizPaidRaw, setBizPaidRaw] = useState("");
  // Can't find the kWh? They can give the bill's dollar total instead (stored in currentBillRaw).
  const [calFigure, setCalFigure] = useState<BillFigure>("kwh");
  const [calEndMonth, setCalEndMonth] = useState(() => (thisMonth() + 11) % 12);
  const [email, setEmail] = useState("");
  // The email they gave for a free bill photo fills "Email me this result" (1 Nov 2026).
  useEffect(() => {
    let saved = "";
    try { saved = window.localStorage.getItem(FREE_EMAIL_KEY) ?? ""; } catch { /* storage off */ }
    if (saved) Promise.resolve().then(() => { setEmail((cur) => cur || saved); setGaveEmail(true); });
  }, []);
  // 9 Nov 2026 (Phil): free results show the saving, then ask for an email before the retailers and plans.
  // Once given (here, or for a free bill photo), it's remembered on this device.
  const [gaveEmail, setGaveEmail] = useState(false);
  const [wantsAlerts, setWantsAlerts] = useState(false);
  const [leadStatus, setLeadStatus] = useState<LeadStatus>("idle");
  const [scanBanner, setScanBanner] = useState<{ retailer: string | null; warnings: string[] } | null>(null);
  // The last bill read and the photos it came from (kept in memory only), so
  // a missing page can be added and the pages read together.
  const [lastBill, setLastBill] = useState<ExtractedBill | null>(null);
  const [billPages, setBillPages] = useState<Blob[]>([]);
  // A gas bill's front page was read on the power check: ask for page 2 before handing over.
  const [gasPagePrompt, setGasPagePrompt] = useState(false);
  // The bill had gas on it too: the result's read strip links to the gas result.
  const [dualGas, setDualGas] = useState(false);
  const [currentRetailer, setCurrentRetailer] = useState("");
  // The rates on their current plan, typed from the bill (or read off it).
  const [ratesForm, setRatesForm] = useState<RatesForm>(EMPTY_RATES_FORM);
  const [showRates, setShowRates] = useState(false);
  // 14 Nov 2026 (Phil: "simplify this page"): what you pay now sits behind a link.
  const [showPay, setShowPay] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  // The bill's usage looked too thin and we used the average; they can insist
  // on their own numbers. Remembered for those exact numbers only.
  const [keepUsageFor, setKeepUsageFor] = useState<string | null>(null);
  const patchRates = (patch: Partial<RatesForm>) => setRatesForm((f) => ({ ...f, ...patch }));
  // Which period the result numbers and charts are shown for.
  // "bill" (2 Nov 2026, Phil): the bill's own period, so every figure lines up with the bill in their hand.
  const [periodChoice, setPeriod] = useState<"bill" | "month" | "quarter" | "year">("month");
  const [restored, setRestored] = useState(false);
  // The saved check got as far as a result last time: "continue" goes back to it.
  const [hadResult, setHadResult] = useState(false);
  // The membership plans are on screen (or above): the sticky "see the
  // cheapest plan" button would only cover them, so it steps aside.
  const [atPricing, setAtPricing] = useState(false);
  // How they came in: "snap" (the bill photo, the main way), "wizard" (the
  // questions), or "read" (we've read a bill; show what we found).
  const [entry, setEntry] = useState<"snap" | "wizard" | "read">("snap");

  // Remember the check in this browser, so a refresh or a return visit
  // doesn't start from scratch. Nothing leaves the device.
  const SAVE_KEY = "utilo.check.v1";
  // Don't save until the saved answers have been read back, or the first
  // save (with empty defaults) would overwrite them.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    let raw: string | null = null;
    try { raw = window.localStorage.getItem(SAVE_KEY); } catch { raw = null; }
    // /check?start=questions or ?start=type skips the photo panel.
    const qs = new URLSearchParams(window.location.search);
    const start = qs.get("start");
    const pcParam = (qs.get("postcode") ?? "").trim();
    if (start === "questions" && /^[38]\d{3}$/.test(pcParam)) {
      pendingPc.current = pcParam;
      setTimeout(() => setPcFromHome(true), 0);
    }
    // /check?for=business (the business page, Dec 2026): start as a business.
    const forBiz = qs.get("for") === "business";
    if (forBiz) setTimeout(() => setPropertyType("business"), 0);
    if (start === "questions" || start === "type") {
      setTimeout(() => { setEntry("wizard"); if (start === "questions") { setQuestionsPage(true); setUsageSource("average"); setQp(2); } else setUsageSource("bill"); }, 0);
    }
    if (!raw) {
      const t0 = setTimeout(() => setHydrated(true), 0);
      return () => clearTimeout(t0);
    }
    // Applied on the next tick so the first paint matches the server's.
    const t = setTimeout(() => {
      try {
        const d = JSON.parse(raw as string);
        if (d.distributor) setDistributor(d.distributor);
        if (typeof d.postcode === "string") setPostcode(d.postcode);
        if (typeof d.days === "number") setDays(d.days);
        if (d.mode) setMode(d.mode);
        if (typeof d.anytime === "number") setAnytime(d.anytime);
        if (typeof d.peak === "number") setPeak(d.peak);
        if (typeof d.shoulder === "number") setShoulder(d.shoulder);
        if (typeof d.offpeak === "number") setOffpeak(d.offpeak);
        if (typeof d.cl === "number") setCl(d.cl);
        if (typeof d.showCl === "boolean") setShowCl(d.showCl);
        if (d.profile) setProfile(normaliseProfile(d.profile));
        // A ?start= link says how they want to go this time; it beats the saved choice.
        if (!start && (d.usageSource === "bill" || d.usageSource === "estimate" || d.usageSource === "average")) setUsageSource(d.usageSource);
        if (typeof d.hasSolar === "boolean") setHasSolar(d.hasSolar);
        if (typeof d.solarExportRaw === "string") setSolarExportRaw(d.solarExportRaw);
        if (typeof d.currentBillRaw === "string") setCurrentBillRaw(d.currentBillRaw);
        if (typeof d.calKwhRaw === "string") setCalKwhRaw(d.calKwhRaw);
        if (d.calFigure === "kwh" || d.calFigure === "dollars") setCalFigure(d.calFigure);
        if (typeof d.calEndMonth === "number" && d.calEndMonth >= 0 && d.calEndMonth <= 11) setCalEndMonth(d.calEndMonth);
        if (typeof d.email === "string") setEmail(d.email);
        if (typeof d.currentRetailer === "string") setCurrentRetailer(d.currentRetailer);
        if (typeof d.customerName === "string") setCustomerName(d.customerName);
        if (typeof d.address === "string") setAddress(d.address);
        if (typeof d.suburb === "string") setSuburb(d.suburb);
        if (!forBiz && (d.propertyType === "home" || d.propertyType === "embedded" || d.propertyType === "business")) setPropertyType(d.propertyType);
        if (d.bizPick === "average" || d.bizPick === "typed") setBizPick(d.bizPick);
        if (typeof d.bizKwhRaw === "string") setBizKwhRaw(d.bizKwhRaw);
        if (typeof d.bizPeakRaw === "string") setBizPeakRaw(d.bizPeakRaw);
        if (typeof d.bizPaidRaw === "string") setBizPaidRaw(d.bizPaidRaw);
        if (typeof d.nmiRaw === "string") setNmiRaw(d.nmiRaw);
        if (d.addressOk === true) setAddressHintOff(true);
        if (d.billCheck && typeof d.billCheck === "object") setBillCheck(cleanBillCheck(d.billCheck));
        // Older saves have no networkFrom: a saved network was the customer's choice.
        setNetworkFrom(["nmi", "bill", "postcode", "manual"].includes(d.networkFrom) ? d.networkFrom : d.distributor ? "manual" : null);
        if (d.inputStep === 2 || d.inputStep === 3) setInputStep(d.inputStep);
        if (d.ratesForm && typeof d.ratesForm === "object") setRatesForm({ ...EMPTY_RATES_FORM, ...d.ratesForm });
        setRestored(true);
        try { setHadResult(!!d.distributor && !!window.localStorage.getItem("utilo.result.v1")); } catch { /* ignore */ }
        // Refreshed on the result page (same tab): stay on it.
        try {
          const nav = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
          const reloaded = nav === "reload" || nav === "back_forward";
          if (reloaded && d.distributor && window.sessionStorage.getItem("utilo.stage") === "results") setStage("results");
        } catch { /* ignore */ }
        // "Join" links point at /check#pricing: with a saved check, go
        // straight to the result and its membership plans.
        if (window.location.hash === "#pricing" && d.distributor) {
          setStage("results");
          setTimeout(() => document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth" }), 400);
        }
      } catch {
        /* ignore a bad saved value */
      }
      setHydrated(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);
  // Anonymous step counts for the owner dashboard (lib/track.ts). Only steps
  // taken after the page has loaded count, so a restored result isn't counted twice.
  const loadedSig = useRef<string | null>(null);
  const startedSent = useRef(false);
  const prevStage = useRef<Stage | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    const sig = `${entry}|${inputStep}|${stage}`;
    if (loadedSig.current === null) loadedSig.current = sig;
    else if (!startedSent.current && sig !== loadedSig.current) {
      startedSent.current = true;
      track("check_started", { distributor });
    }
    const prev = prevStage.current;
    prevStage.current = stage;
    if (prev === "input" && stage === "results") track("check_completed", { distributor, usage: usageSource });
  }, [hydrated, entry, inputStep, stage, distributor, usageSource]);
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({ distributor, postcode, days, mode, anytime, peak, shoulder, offpeak, cl, showCl, profile, usageSource, hasSolar, solarExportRaw, currentBillRaw, calKwhRaw, calEndMonth, calFigure, email, inputStep, currentRetailer, customerName, address, suburb, ratesForm, propertyType, bizPick, bizKwhRaw, bizPeakRaw, bizPaidRaw, nmiRaw, networkFrom, addressOk: addressHintOff, billCheck: billCheck ? forStorage(billCheck) : null }),
      );
    } catch {
      /* storage unavailable */
    }
  }, [distributor, postcode, days, mode, anytime, peak, shoulder, offpeak, cl, showCl, profile, usageSource, hasSolar, solarExportRaw, currentBillRaw, calKwhRaw, calEndMonth, calFigure, email, inputStep, currentRetailer, customerName, address, suburb, ratesForm, propertyType, bizPick, bizKwhRaw, bizPeakRaw, bizPaidRaw, nmiRaw, networkFrom, addressHintOff, billCheck, hydrated]);

  // The home page's postcode, once saved answers are read back (so they can't overwrite it), and again when the suburb list arrives.
  useEffect(() => {
    if (!hydrated || !pendingPc.current) return;
    const pc = pendingPc.current;
    if (localities) pendingPc.current = null;
    const t = setTimeout(() => applyPostcode(pc), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, localities]);

  // The suburb list is ~20 KB gzipped, so it loads after the page, not with it.
  useEffect(() => {
    let live = true;
    import("@/lib/vicLocalities")
      .then((m) => { if (live) setLocalities(m.VIC_LOCALITIES); })
      .catch(() => { /* no list: the postcode check is skipped, never blocking */ });
    return () => { live = false; };
  }, []);

  // Current plan pricing for the dashboard ("Your rates vs the cheapest").
  useEffect(() => {
    if (!hydrated) return;
    const rates = ratesFromForm(ratesForm);
    try {
      if (!rates && !ratesForm.planName && ratesForm.priceType === "unsure" && !ratesForm.discountEnds) return;
      window.localStorage.setItem(
        "utilo.pricing.v1",
        JSON.stringify({
          planName: ratesForm.planName || null,
          rates,
          priceType: ratesForm.priceType === "unsure" ? null : ratesForm.priceType,
          fixedUntil: ratesForm.priceType === "fixed" && ratesForm.fixedUntil ? ratesForm.fixedUntil : null,
          discountEndsAt: ratesForm.discountEnds || null,
        }),
      );
    } catch { /* storage unavailable */ }
  }, [ratesForm, hydrated]);

  function startFresh() {
    try { window.localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    window.location.reload();
  }

  // Best-effort network guess whenever a 4-digit postcode is entered — run
  // directly from the input's onChange (a real user event) rather than an
  // effect, so it's one state update, not a derived cascade. The person can
  // always still pick a different network from the grid below; doing so is
  // tracked as its own event too, so a postcode edit never silently
  // overwrites a manual pick without the person seeing it change.
  function applyPostcode(raw: string) {
    const cleaned = raw.replace(/\D/g, "").slice(0, 4);
    setPostcode(cleaned);
    // Offer only this postcode's suburbs: pick it when there's just one, and
    // clear a suburb from another postcode so the two can't disagree.
    if (localities && cleaned.length === 4) {
      const list = suburbsIn(localities, cleaned);
      if (list.length === 1) setSuburb(list[0]);
      else if (list.length > 1 && !list.some((x) => x.toLowerCase() === suburb.trim().toLowerCase())) setSuburb("");
      setSuburbNotListed(false);
    }
    const guess = cleaned.length === 4 ? guessDistributorFromPostcode(cleaned) : null;
    // A meter number, the bill or the customer's own pick beats a postcode guess.
    if (networkFrom === "nmi" || networkFrom === "bill" || networkFrom === "manual") return;
    if (guess) {
      setDistributor(guess);
      setNetworkFrom("postcode");
    } else {
      setNetworkFrom(null);
    }
  }

  /** Meter number typed in: it tells us the network exactly. */
  function applyNmi(raw: string) {
    setNmiRaw(raw.slice(0, 14));
    const c = checkNmi(raw);
    if (c.status === "network") {
      setDistributor(c.network);
      setNetworkFrom("nmi");
    }
  }

  function patchProfile(patch: Partial<HomeProfile>) {
    setProfile((p) => {
      const next = { ...p, ...patch };
      // Counting panels: the system size follows the count and their age.
      if (next.solarInput === "panels") next.solarKw = panelsToKw(next.solarPanels, next.solarAge);
      return next;
    });
  }
  // The home questions never price a business (Dec 2026): a business without a bill uses its average or its own kWh.
  const useEst = usageSource === "estimate" && propertyType !== "business";
  // No bill: every question on one page, with the usage estimate updating live.
  // The one-page questions start on the average home (4,000 kWh a year) and
  // stay on one page when someone picks it there.
  const onePage = useEst || (questionsPage && (usageSource === "average" || (usageSource === "estimate" && propertyType === "business")));
  // Which of the three usage options is open on the one-page questions.
  const usagePick: "average" | "home" | "bill" = usageSource === "average" ? "average" : billRowOpen ? "bill" : "home";
  // The average home needs no questions about the home: straight to the estimate.
  // 14 Nov 2026: typing in your own kWh skips them too (only "Not sure?" asks about the home).
  // Questions first, postcode last (Phil, 2 Nov 2026): page 1 (home or business, postcode) comes just before the estimate.
  // A postcode from the home page that gives us the network skips that step (3 Nov 2026, Phil: "minimise the pages").
  // The suburb isn't needed to price plans (the postcode sets the network), so a postcode with
  // several suburbs skips it too. A PO Box, unknown or mismatched postcode still stops there.
  const pcLoc = pcFromHome ? checkLocality(localities, postcode, suburb) : null;
  const skipPlace = pcFromHome && networkFrom !== null && propertyType !== "embedded" && (pcLoc?.status === "ok" || pcLoc?.status === "needSuburb");
  const qPages: (1 | 2 | 3 | 4 | 5)[] = (usagePick !== "home" || propertyType === "business" ? [2, 1, 5] : [2, 3, 4, 1, 5]).filter((n) => !(skipPlace && n === 1)) as (1 | 2 | 3 | 4 | 5)[];
  const qIdx = Math.max(0, qPages.indexOf(qp));
  const Q_TITLES: Record<number, string> = { 1: "Where you live", 2: "Your usage", 3: "About your home", 4: "Anything else", 5: "Your estimate" };
  function goQ(to: 1 | 2 | 3 | 4 | 5, dir: "fwd" | "back") {
    setQDir(dir);
    setQp(to);
    scrollToTop();
  }
  const qNext = () => goQ(qPages[Math.min(qPages.length - 1, qIdx + 1)], "fwd");
  const qBack = () => goQ(qPages[Math.max(0, qIdx - 1)], "back");
  function pickUsage(p: "average" | "home" | "bill") {
    setQuestionsPage(true);
    if (p === "average") { setUsageSource("average"); return; }
    setUsageSource("estimate");
    if (p === "home") {
      // Set the bill's kWh aside so the estimate comes from the answers alone.
      if (calKwhRaw) setSavedKwhRaw(calKwhRaw);
      setCalKwhRaw("");
      setCalFigure("kwh");
      setBillRowOpen(false);
    } else {
      if (!calKwhRaw && savedKwhRaw) setCalKwhRaw(savedKwhRaw);
      setBillRowOpen(true);
    }
  }
  const onStep1 = onePage || inputStep === 1;
  // Dec 2026: a small business is priced on business plans (loaded when Business is picked).
  const isBiz = propertyType === "business";
  const bizPlans = useBusinessPlans(isBiz);
  const planList: readonly PlanRow[] = isBiz ? bizPlans ?? NO_PLANS : PLANS;
  const bizLoading = isBiz && bizPlans === null;
  // The Home | Business switch shows on the first screen of the check only: the bill-photo screen and the
  // first page of the questions. (The typed-in path has its own "What are you checking?" tiles.)
  const segSwitchOn = stage === "input" && !billFlag && (entry === "snap" || (entry === "wizard" && onePage && qp === qPages[0]));
  const bizKwh = parseFloat(bizKwhRaw);
  const bizShare = Math.min(1, Math.max(0, (parseFloat(bizPeakRaw) || BUSINESS_PEAK_SHARE * 100) / 100));
  const bizYearKwh = isBiz && bizPick === "typed" && bizKwh > 0 ? bizKwh : BUSINESS_AVG_KWH;
  const bizPaidYear = parseFloat(bizPaidRaw);
  function pickBiz(p: "average" | "typed") {
    setQuestionsPage(true);
    setBizPick(p);
    setUsageSource("average");
  }
  // Name and street on page 1 only to check what a bill read gave us; otherwise just the postcode.
  const showWho = !onePage && !!lastBill;
  const qn = (k: number) => (onePage ? k - 1 : k);
  // Victorian postcodes start with 3 (or 8 for PO boxes). Others can't be priced yet.
  const nonVic = postcode.length === 4 && !/^[38]/.test(postcode);
  const nmiStatus = checkNmi(nmiRaw);
  const loc = checkLocality(localities, postcode, suburb);
  const locSuburbs = loc.status === "needSuburb" || loc.status === "mismatch" || loc.status === "ok" ? loc.suburbs : [];
  // The suburb as the list spells it ("ALTONA NORTH" off a bill -> "Altona North").
  const suburbListed = locSuburbs.find((x) => x.toLowerCase() === suburb.trim().toLowerCase()) ?? "";
  // An address note (business words, or a unit) waiting for an answer.
  const addressNote = propertyType === "home" && !addressHintOff ? addressHint(address) : null;
  // Known when it came from the meter number, the bill, the postcode or the customer.
  const networkKnown = networkFrom !== null;
  // With a bill's kWh, the answers set the shape of the year and the bill sets the level.
  // Their own plan's rates, when typed or read off a bill.
  const myRates = useMemo(() => ratesFromForm(ratesForm), [ratesForm]);
  // A dollar total turned into kWh: at their own rates when we have them, else the default offer's.
  const kwhFromDollars = useMemo(
    () => kwhFromBill({ billTotal: parseFloat(currentBillRaw), days, distributor, rates: myRates }),
    [distributor, currentBillRaw, days, myRates],
  );
  // The kWh the estimate is matched to: the bill's kWh, or, with only a dollar
  // total, the kWh that total stands for. (A dollar total with usage from the
  // answers alone priced the plans and the bill on different usage.)
  const typedCalKwh = parseFloat(calKwhRaw);
  const calKwh = calFigure === "dollars" ? kwhFromDollars ?? 0 : typedCalKwh > 0 ? typedCalKwh : kwhFromDollars ?? 0;
  const billForecast = useMemo(
    () => (useEst && calKwh > 0 ? forecastFromBill(profile, { kwh: calKwh, days, endMonth: calEndMonth }) : null),
    [useEst, calKwh, profile, days, calEndMonth],
  );
  const est = useMemo(() => {
    const e = estimateUsage(profile, days);
    return billForecast ? scaleEstimate(e, billForecast.factor) : e;
  }, [profile, days, billForecast]);
  // Not enough to go on: they picked the average, or their bill's usage is
  // too thin to compare on (under a week, or under 1 kWh a day without solar).
  // Then we use the average Victorian home, 4,000 kWh a year.
  const avg = useMemo(
    () => (isBiz ? businessAverageUsage(days, bizYearKwh, bizPick === "typed" ? bizShare : BUSINESS_PEAK_SHARE) : averageUsage(days)),
    [days, isBiz, bizYearKwh, bizPick, bizShare],
  );
  const typedSolarExport = hasSolar || profile.hasSolar ? parseFloat(solarExportRaw) || 0 : 0;
  const billUsageThin =
    usageSource === "bill" &&
    (mode === "detailed" ? peak + shoulder + offpeak : anytime) + cl > 0 &&
    usageIsIncomplete({ days, peak: mode === "detailed" ? peak : 0, shoulder: mode === "detailed" ? shoulder : 0, offpeak: mode === "detailed" ? offpeak : 0, anytime: mode === "simple" ? anytime : 0, cl, solarExportKwh: typedSolarExport });
  const usageSig = JSON.stringify([days, mode, anytime, peak, shoulder, offpeak, cl]);
  const useAvg = usageSource === "average" || (isBiz && usageSource === "estimate") || (billUsageThin && keepUsageFor !== usageSig);
  // With no bill, a solar export figure typed from a bill beats the model's guess.
  const solarExportKwh = useEst ? (typedSolarExport > 0 ? typedSolarExport : est.solarExportKwh) : useAvg ? 0 : typedSolarExport;
  const hasSolarEff = useEst ? profile.hasSolar : hasSolar || profile.hasSolar;
  const clKwh = useEst ? est.cl : useAvg ? 0 : cl;

  function handleBillExtracted(bill: ExtractedBill, pages: Blob[] = []) {
    setLastBill(bill);
    // An email given to unlock this photo also fills "Email me this result".
    try { const em = window.localStorage.getItem(FREE_EMAIL_KEY); if (em) setEmail((cur) => cur || em); } catch { /* storage off */ }
    setBillPages(pages);
    // The current plan's rates and fixed/variable terms: shown in step 3 to check, and saved for the dashboard.
    setRatesForm(
      ratesToForm(bill.currentRates ?? null, {
        planName: bill.planName ?? "",
        priceType: bill.priceType ?? "unsure",
        fixedUntil: bill.priceFixedUntil ?? "",
        discountEnds: bill.discountEndsAt ?? "",
      }),
    );
    if (bill.currentRates) setShowRates(true);
    // Gas on the bill (gas-only or dual): keep it for the gas check.
    if (bill.gasMj) {
      try {
        window.localStorage.setItem(
          "utilo.gas.v1",
          JSON.stringify({ zone: bill.gasDistributor ?? "Australian Gas Networks", days: bill.gasBillingDays ?? bill.billingDays ?? 91, mj: Math.round(bill.gasMj), billRaw: gasChargesForComparison(bill).total ? String(gasChargesForComparison(bill).total) : "", planName: bill.gasPlanName ?? "", fromBill: true, retailer: bill.retailerName ?? "" }),
        );
      } catch { /* ignore */ }
    }
    if (bill.fuel === "gas") {
      // 7 Nov 2026: a gas bill on the power check. A front page alone (amount due, no MJ)
      // stops here and asks for page 2; a full read is handed to the gas check so they
      // don't upload twice.
      if (shouldAskForAnotherPage(bill) && pages.length > 0) {
        setGasPagePrompt(true);
        scrollToTop();
        return;
      }
      setGasPagePrompt(false);
      try { window.sessionStorage.setItem("utilo.gasHandoff", JSON.stringify(bill)); } catch { /* ignore */ }
      router.push("/gas");
      return;
    }
    // Network: the meter number is exact, then the bill's own wording, then the postcode.
    const nmiCheck = bill.nmi ? checkNmi(bill.nmi) : null;
    if (bill.nmi) setNmiRaw(bill.nmi);
    if (nmiCheck?.status === "network") {
      setDistributor(nmiCheck.network);
      setNetworkFrom("nmi");
    } else if (bill.distributor) {
      setDistributor(bill.distributor);
      setNetworkFrom("bill");
    } else if (bill.postcode) {
      const guess = guessDistributorFromPostcode(bill.postcode);
      if (guess) {
        setDistributor(guess);
        setNetworkFrom("postcode");
      }
    }
    setBillCheck(billCheckFromBill(bill));
    // Is this a home on its own account? Flag business, embedded network or large sites.
    const billKwh = (bill.anytimeKwh ?? 0) + (bill.peakKwh ?? 0) + (bill.shoulderKwh ?? 0) + (bill.offpeakKwh ?? 0) + (bill.controlledLoadKwh ?? 0);
    const yearlyKwh = bill.billingDays ? (billKwh / bill.billingDays) * 365 : 0;
    const vicPostcode = !bill.postcode || /^[38]/.test(bill.postcode);
    const flag: "business" | "embedded" | "large" | null = (
      bill.embeddedNetwork || (nmiCheck?.status === "notVictorian" && vicPostcode)
        ? "embedded"
        : propertyType !== "business" && (bill.accountType === "business" || (bill.demandCharge && bill.accountType !== "residential" && bill.demandKw === null))
          ? "business"
          : yearlyKwh > SMALL_CUSTOMER_KWH_PER_YEAR
            ? "large"
            : null
    );
    setBillFlag(flag);
    if (bill.billingDays !== null) {
      setDays(bill.billingDays);
      // Show figures for the bill's own period (34 days, 56 days...), so "Your bill" matches the total printed on it.
      setPeriod("bill");
    }
    // A home on a demand tariff: its max kW lets demand plans be priced for it.
    setDemandKw(bill.demandCharge && bill.demandKw !== null ? bill.demandKw : null);
    setUsageSource("bill");
    if (bill.usageMode) setMode(bill.usageMode);
    if (bill.usageMode === "simple" && bill.anytimeKwh !== null) setAnytime(bill.anytimeKwh);
    if (bill.usageMode === "detailed") {
      if (bill.peakKwh !== null) setPeak(bill.peakKwh);
      if (bill.shoulderKwh !== null) setShoulder(bill.shoulderKwh);
      if (bill.offpeakKwh !== null) setOffpeak(bill.offpeakKwh);
    }
    if (bill.controlledLoadKwh !== null && bill.controlledLoadKwh > 0) {
      setCl(bill.controlledLoadKwh);
      setShowCl(true);
    }
    if (bill.currentBill !== null) setCurrentBillRaw(String(bill.currentBill));
    setBillDue(bill.amountDue ?? null);
    if (bill.customerName) setCustomerName(bill.customerName);
    if (bill.address) setAddress(bill.address);
    if (bill.suburb) setSuburb(bill.suburb);
    if (bill.postcode) setPostcode(bill.postcode);
    if (bill.hasSolar) {
      setHasSolar(true);
      patchProfile({ hasSolar: true });
      if (bill.solarExportKwh !== null) setSolarExportRaw(String(bill.solarExportKwh));
    }

    const warnings = [...bill.warnings];
    const hasUsage =
      bill.usageMode === "simple" ? bill.anytimeKwh !== null : bill.peakKwh !== null || bill.offpeakKwh !== null;
    // When a page looks missing, the page prompt says what's missing instead.
    const askPage = shouldAskForAnotherPage(bill);
    if (!bill.distributor && !bill.postcode) warnings.push("Couldn't tell which network you're on — please check Step 1 below.");
    if (bill.billingDays === null && !askPage) warnings.push("Couldn't find your billing period length — please check Step 3.");
    if (!hasUsage && !askPage) warnings.push("Couldn't find your usage figures — please check Step 3.");

    if (bill.retailerName) {
      const hit = RETAILERS.find((r) => bill.retailerName!.toLowerCase().includes(r.toLowerCase().split(" ")[0]));
      if (hit) setCurrentRetailer(hit);
    }
    // A dual-fuel bill: the gas part is kept for the gas check (above). That's a note,
    // not a doubt, so it doesn't stop a clean read going straight to the result (7 Nov 2026).
    const dual = bill.fuel === "dual" && !!bill.gasMj;
    setDualGas(dual);
    if (dual) warnings.push("We also read the gas part of this bill. See your gas result on the gas check page after this.");
    setScanBanner({ retailer: bill.retailerName, warnings });

    // Read from the results page: stay there; the numbers update in place.
    if (stage === "results") return;
    const network = bill.distributor ?? (bill.postcode ? guessDistributorFromPostcode(bill.postcode) : null);
    const outsideVic = !!bill.postcode && bill.postcode.length === 4 && !/^[38]/.test(bill.postcode);
    if (network && !outsideVic && hasUsage && bill.billingDays !== null) {
      setEntry("read");
      // A clean read goes straight to the result (1 Nov 2026): everything we need was on the
      // bill, nothing to check. A strip at the top of the result shows what we read, with a
      // way back to change it. Anything doubtful still stops at the "here's what we read" card.
      const clean = warnings.length === (dual ? 1 : 0) && !askPage && !flag && bill.currentBill !== null && nmiCheck?.status !== "notVictorian";
      if (clean) {
        setStage("results");
        scrollToTop();
        return;
      }
    } else {
      setEntry("wizard");
      setInputStep(!network || outsideVic ? 1 : 3);
    }
    scrollToTop();
  }

  const typedBill = currentBillRaw === "" ? null : parseFloat(currentBillRaw);
  // An estimate is priced as single rate unless they said their bill is time of use.
  const estBands = bandsForTariff(est, profile);
  const usagePeak = useEst ? estBands.peak : useAvg ? avg.peak : mode === "detailed" ? peak : 0;
  const usageShoulder = useEst ? estBands.shoulder : useAvg ? avg.shoulder : mode === "detailed" ? shoulder : 0;
  const usageOffpeak = useEst ? estBands.offpeak : useAvg ? avg.offpeak : mode === "detailed" ? offpeak : 0;
  const usageAnytime = useEst ? estBands.anytime : useAvg ? avg.anytime : mode === "simple" ? anytime : 0;
  const usage = {
    days,
    peak: usagePeak,
    shoulder: usageShoulder,
    offpeak: usageOffpeak,
    anytime: usageAnytime,
    cl: clKwh,
    solarExportKwh,
    demandKw: usageSource === "bill" ? demandKw : null,
  };
  // Why the customer can't move on yet (shown under the step), if anything.
  // Not shown while the postcode is still empty or half-typed: the greyed
  // button is enough there, and red text before they've typed reads as an error.
  const quietBlock = onStep1 && propertyType !== "embedded" && postcode.length < 4;
  const blockReason =
    onStep1 && propertyType === "embedded"
      ? "Utilo can't compare embedded networks yet."
      : onStep1 && nonVic
      ? "We can only check Victorian addresses for now."
      : onStep1 && postcode.length < 4
      ? "Enter your postcode so we can work out your network."
      : onStep1 && loc.status === "poBox"
      ? `${postcode} is a PO Box postcode. Use the postcode of the home's street address.`
      : onStep1 && loc.status === "unknown"
      ? `We can't find postcode ${postcode} in Victoria. Check it against your bill.`
      : onStep1 && loc.status === "needSuburb" && !skipPlace
      ? "Pick your suburb."
      : onStep1 && loc.status === "mismatch"
      ? `${suburb} is in postcode ${loc.suburbPostcodes.join(" or ")}, not ${postcode}. Fix the postcode or the suburb.`
      : onStep1 && addressNote
      ? "Answer the note about your address first."
      : onStep1 && !networkKnown
      ? "Pick your network, or enter your meter number (NMI) from your bill."
      : billFlag
      ? "Check the note above about your bill first."
      : inputStep === 3 && usageSource === "bill" && usagePeak + usageShoulder + usageOffpeak + usageAnytime <= 0
        ? "Snap your bill, or enter the kWh it shows. No bill, or not sure? Pick “No, estimate it for me”, or use the average home."
        : "";
  // Their own plan priced from the rates they typed. Used as "what you pay
  // now" when they didn't type a bill total.
  const ratesCost = costFromRates(myRates, usage);
  const usageKwh = usage.peak + usage.shoulder + usage.offpeak + usage.anytime + usage.cl;
  const typedBillOk = typedBill !== null && !Number.isNaN(typedBill) && typedBill > 0;
  // An estimate compares on the year's average for these days, but the bill
  // covered its own months (a winter quarter uses more). Put the bill on the
  // same usage, at its own price per kWh, before comparing.
  // Only a dollar total, no kWh and no rates: we worked out their usage from
  // it at the default offer's prices, so "what you pay" would just be the
  // default offer again. Compare against the default offer, and say so,
  // rather than call it their bill (it would claim savings they may not get).
  const dollarsOnly = useEst && typedBillOk && !(calFigure === "kwh" && typedCalKwh > 0) && !myRates;
  const billMoved =
    !dollarsOnly && useEst && typedBillOk && billForecast && calKwh > 0 && Math.abs(usageKwh - calKwh) / calKwh > 0.02
      ? { from: typedBill as number, kwh: calKwh, to: billAtUsage({ billTotal: typedBill as number, billKwh: calKwh, usageKwh, days, supplyPerDay: myRates?.supply ?? VDO[distributor].supply }) }
      : null;
  // With the average home's usage, a bill total for their own (thin) usage
  // can't be compared; their rates priced at the average usage can. And a
  // bill total that doesn't fit the usage isn't compared as is (see billReconcile).
  const reconciled = reconcileBill({
    // A business typing its own yearly kWh can give what it pays a year too (Dec 2026).
    billTotal: isBiz && usageSource !== "bill"
      ? (bizPick === "typed" && bizKwh > 0 && bizPaidYear > 0 ? (bizPaidYear * days) / 365 : null)
      : useAvg || !typedBillOk || dollarsOnly ? null : billMoved ? billMoved.to : (typedBill as number),
    rates: myRates,
    usage,
    distributor,
    business: isBiz,
  });
  const billMismatch = reconciled.mismatch;
  const currentBill = reconciled.you !== null ? Math.round(reconciled.you * 100) / 100 : null;
  // "Your bill" is the bill itself; priced from their rates, it's their plan.
  const youName = reconciled.basis === "rates" ? "Your plan" : "Your bill";
  function applyBillKwh(kwh: number) {
    if (useEst) {
      setCalFigure("kwh");
      setCalKwhRaw(String(kwh));
    } else if (mode === "simple") {
      setAnytime(kwh);
    } else {
      const sum = peak + shoulder + offpeak;
      if (sum > 0) {
        const f = kwh / sum;
        setPeak(Math.round(peak * f));
        setShoulder(Math.round(shoulder * f));
        setOffpeak(Math.round(offpeak * f));
      } else {
        setMode("simple");
        setAnytime(kwh);
      }
    }
  }

  const matches = useMemo(
    () =>
      rankPlans(distributor, {
        days,
        peak: usagePeak,
        shoulder: usageShoulder,
        offpeak: usageOffpeak,
        anytime: usageAnytime,
        cl: clKwh,
        solarExportKwh,
        demandKw: usageSource === "bill" ? demandKw : null,
      }, { ev: !isBiz && profile.ev, hasSolar: hasSolarEff, currentRetailer: currentRetailer || null, plans: isBiz ? planList : undefined }),
    [distributor, days, usagePeak, usageShoulder, usageOffpeak, usageAnytime, clKwh, solarExportKwh, demandKw, usageSource, profile.ev, hasSolarEff, currentRetailer, isBiz, planList],
  );
  // Retailers with at least one plan priced for this home (the list's "cheapest per retailer" count).
  const retailersHere = useMemo(() => new Set(matches.map((m) => m.plan[0])).size, [matches]);
  // Discounts, sign-up requirements, credits and fees for an offer, for this household.
  const household = { hasSolar: hasSolarEff, currentRetailer: currentRetailer || null };
  const offerFor = (p: PlanRow) => describeOffer(fuelOf(p), p[0], p[2], p[1], household);
  const totalInDist = useMemo(() => planList.filter((p) => p[1] === distributor && ((!isBiz && profile.ev) || !isEvFriendly(p))).length, [distributor, profile.ev, planList, isBiz]);
  const haveBill = currentBill !== null && !Number.isNaN(currentBill);
  const retailerBest = useMemo(
    () => (currentRetailer ? matches.find((m) => m.plan[0] === currentRetailer && !m.restricted) ?? null : null),
    [matches, currentRetailer],
  );


  // Benchmark: what they pay now if given, else the Victorian Default Offer
  // priced at THIS household's usage (not the generic typical-household figure).
  const bench = haveBill ? (currentBill as number) : vdoBillFor(isBiz ? "business" : "home", distributor, usage);
  const member = useMember();
  const PERIOD_LABEL = { month: "a month", quarter: "a quarter", year: "a year" } as const;
  // "Your bill" needs a bill; without one, a month.
  // 14 Nov 2026 (Phil): the free check shows yearly figures only, no period tabs.
  const period = member !== true ? "year" : periodChoice === "bill" && !(haveBill && days > 0) ? "month" : periodChoice;
  const perLabel = period === "bill" ? `for ${days} days` : PERIOD_LABEL[period];
  // The bill's own period first, then a quarter (or a month, if the bill is already about a quarter) and a year, both scaled from it.
  const periodOptions: ("bill" | "month" | "quarter" | "year")[] = haveBill && days > 0 ? ["bill", Math.abs(days - 365 / 4) <= 3 ? "month" : "quarter", "year"] : ["month", "quarter", "year"];
  // Scale from the entered billing period to the chosen display period.
  const k = period === "bill" ? 1 : periodScale(period, days);

  // The phone's Back gesture on the result goes back to the answers (not off
  // the site), and a refresh in the same tab keeps the result on screen.
  useEffect(() => {
    if (!hydrated) return;
    try { window.sessionStorage.setItem("utilo.stage", stage); } catch { /* ignore */ }
    if (stage !== "results") return;
    if (!(window.history.state && window.history.state.utiloResult)) window.history.pushState({ ...(window.history.state ?? {}), utiloResult: true }, "");
    const onPop = () => setStage("input");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [stage, hydrated]);

  useEffect(() => {
    if (stage !== "results") return;
    const check = () => {
      const el = document.getElementById("pricing");
      setAtPricing(!!el && el.getBoundingClientRect().top < window.innerHeight - 80);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => { window.removeEventListener("scroll", check); window.removeEventListener("resize", check); };
  }, [stage]);

  // Keep the latest result in this browser so the dashboard can show it
  // (and so a member's details are ready if they join).
  const topForSave = topOpen(matches);
  useEffect(() => {
    if (stage !== "results" || !topForSave) return;
    try {
      window.localStorage.setItem(
        "utilo.result.v1",
        JSON.stringify({
          savedAt: new Date().toISOString(),
          distributor,
          days,
          haveBill,
          bench,
          bestRetailer: topForSave.plan[0],
          bestPlan: topForSave.plan[2],
          bestTotal: topForSave.total,
          source: useEst || useAvg ? "answers" : haveBill ? "bill" : "manual",
        }),
      );
    } catch { /* ignore */ }
  }, [stage, topForSave, distributor, days, haveBill, bench, useEst, useAvg]);

  const potentialWithTou = useMemo(
    () => planList.filter((p) => p[1] === distributor && p[6] !== null && ((!isBiz && profile.ev) || !isEvFriendly(p))).length,
    [distributor, profile.ev, planList, isBiz],
  );
  const showUnlock = mode === "simple" && potentialWithTou > 0;

  async function handleLeadSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLeadStatus("saving");
    // Saved by the server, which re-works-out the result from this usage.
    const res = await fetch("/api/lead", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email, distributor, days, usageMode: useEst || useAvg ? "detailed" : mode,
        peak: usage.peak, shoulder: usage.shoulder, offpeak: usage.offpeak, anytime: usage.anytime, cl: usage.cl,
        currentBill, wantsAlerts, customerName, address, suburb, postcode, currentRetailer,
        hasSolar: hasSolarEff, solarExportKwh: hasSolarEff ? solarExportKwh : 0, homeProfile: profile,
        // 8 Nov 2026: what the result email's "From your bill" line is built from.
        supplyPerDay: myRates?.supply ?? null, readingType: billCheck?.readingType ?? null, fees: billCheck?.fees ?? [], discountLost: billCheck?.discountLost === true,
        segment: isBiz ? "business" : "home",
      }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    // Saved but the email didn't go (the email service isn't working): say so, don't claim it was sent.
    setLeadStatus(res?.ok ? (body?.emailed === false ? "notSent" : "saved") : "error");
    // The same email unlocks the next free bill photo.
    if (res?.ok) {
      adEvent("Lead"); // 15 Dec 2026: only for visitors who came from an ad
      try { window.localStorage.setItem(FREE_EMAIL_KEY, email.trim().toLowerCase()); } catch { /* storage off */ }
      // Coming through the email step: open the results and take them to the plans.
      if (!gaveEmail) {
        setGaveEmail(true);
        setTimeout(() => document.getElementById("plans-compared")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
      }
    }
  }

  // The cheapest plan this household can get (offers needing a membership,
  // existing customers only and so on stay in the list but aren't picked).
  const top = topOpen(matches);
  // Every plan by name for everyone (FREE_SHOWS_NAMES); Plus is sold on
  // watching. `free` decides where the Plus pitch goes, `locked` whether names hide.
  const free = member !== true;
  const locked = free && !FREE_SHOWS_NAMES;
  const gated = free && hydrated && !gaveEmail && leadStatus !== "saved" && leadStatus !== "notSent";
  // Free users see plans from #3 on; the cheapest ones are for members.
  const TOP_LOCKED = 2;
  const FREE_ROWS = 3;
  // 7 Nov 2026: for the free hero, how much the market moved on this network.
  const heroChanges = useMemo(() => { try { const m = marketActivity({ days: 30 }); return m.ready ? m.newOffers + m.priceChanges : 0; } catch { return 0; } }, []);
  const joinScroll = () => {
    track("unlock_clicked", { distributor });
    document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  // Same rule as the dashboard: with a real bill, only call it a saving when
  // it's worth at least WORTH_SWITCHING_PER_YEAR a year.
  const yearlySave = top && days > 0 ? (bench - top.total) * (365 / days) : 0;
  const worthSwitching = haveBill ? yearlySave >= WORTH_SWITCHING_PER_YEAR : yearlySave > 0;


  // Each plan against the Victorian Default Offer for the same usage (%).
  const vdoForUsage = vdoBillFor(isBiz ? "business" : "home", distributor, usage);
  const vsVdo = (total: number) => (vdoForUsage > 0 ? (total - vdoForUsage) / vdoForUsage : 0);
  const pctVdo = (x: number) => { const n = Math.round(x * 100); return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}%`; };
  const kwhInPeriod = usagePeak + usageShoulder + usageOffpeak + usageAnytime + clKwh;
  // Plain numbers for the result: a month and a year, stay vs switch.
  // A bill of about a month (27-34 days) shows as it is, the same rule as the plan list, so
  // "Your bill now" matches the total printed on the bill; other bills are scaled to 365/12 days.
  const perMonth = (x: number) => (days > 0 ? x * periodScale("month", days) : 0);
  const perYear = (x: number) => (days > 0 ? (x * 365) / days : 0);
  // Same plan name, older price? Price the bill's own rates on this usage and
  // compare with today's version of the plan from the same retailer.
  const billPlanName = ratesForm.planName.trim();
  // The cheapest plan has the same name as the plan on their bill: older rates vs today's (2 Nov 2026).
  const currentPlanSame = (m: { plan: readonly unknown[] }) => !!billPlanName && samePlanName(billPlanName, m.plan[2] as string, m.plan[0] as string);
  const sameNamePlans = currentRetailer && billPlanName
    ? matches.filter((m) => m.plan[0] === currentRetailer && m.plan[3] === "MARKET" && samePlanName(billPlanName, m.plan[2], currentRetailer))
    : [];
  const todaysVersion = sameNamePlans[0] ?? null;
  // Same base as the headline (your bill total) so the two savings agree; your rates only when there's no total.
  const yourPlanCost = haveBill ? bench : ratesCost.ok ? ratesCost.total : null;
  const olderVersionGap = todaysVersion && yourPlanCost !== null ? yourPlanCost - todaysVersion.total : 0;
  const onOlderVersion = !!todaysVersion && perYear(olderVersionGap) >= 20;
  // Free list: the two cheapest plans (and anything above the cheapest one
  // anyone can get) are locked, with price and saving but no name. The next
  // three are open; the rest sit behind the members' teaser.
  const filtering = offerFilter !== "all" || tariffFilter !== "all";
  const filteredMatches = filtering
    ? matches.filter((m) => ((member !== true ? "MARKET" : offerFilter) === "all" || m.plan[3] === (member !== true ? "MARKET" : offerFilter)) && (tariffFilter === "all" || (tariffFilter === "single" ? m.plan[5] !== null : m.plan[5] === null)))
    : matches;
  const perRetailer = cheapestPerRetailer(filteredMatches, filteredMatches.includes(top as (typeof matches)[number]) ? top : null);
  const listed = allPlans ? filteredMatches : perRetailer;
  const lockedTop = locked && top ? listed.slice(0, Math.max(TOP_LOCKED, listed.indexOf(top) + 1)) : [];
  const isLockedPlan = (m: (typeof matches)[number] | null | undefined) => !!m && lockedTop.includes(m);
  const listRows = locked ? listed.slice(lockedTop.length, lockedTop.length + FREE_ROWS) : listed;
  const hiddenRows = locked ? listed.slice(lockedTop.length + FREE_ROWS) : [];
  const rankOf = (m: (typeof matches)[number]) => listed.indexOf(m) + 1;
  // Where "your bill" sits among the plans: just before the first one that costs more.
  const ROWS_FIRST = 6;
  const shownRows = locked ? listRows : listRows.slice(0, rowCount);
  const foldedRows = locked ? [] : listRows.slice(rowCount);
  // "Our pick" with no strings: the cheapest open plan whose price doesn't lean on
  // pay-on-time or direct-debit discounts, when that isn't the cheapest plan already.
  const noStrings = (() => {
    const pick = listed.find((m) => !m.restricted && (billDetail(m.plan, usage)?.conditionalDiscount ?? 0) < 0.005);
    return pick && pick !== top ? pick : null;
  })();
  function openTopRow() {
    const i = top ? shownRows.indexOf(top) : -1;
    if (i >= 0 && top) setExpandedKey(top.plan[0] + top.plan[2] + i);
    setTimeout(() => (document.getElementById("top-plan") ?? document.getElementById("plans-compared"))?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  }
  const billAt = shownRows.findIndex((m) => m.total > bench + 0.005);
  const beatBill = listed.filter((m) => m.total < bench - 0.005).length;
  // Every shown plan beats the bill and some members-only ones do too: the marker goes below those.
  const billAfterHidden = billAt === -1 && [...hiddenRows, ...foldedRows].some((m) => m.total < bench - 0.005);
  // Is the marker on the page at all? (The top strip only jumps when it is.)
  const billShown = billAt >= 0 || billAfterHidden || (billAt === -1 && shownRows.length > 0);
  const billMark = (
    <div id="your-bill-mark" className={r.billMark} role="note" tabIndex={-1}>
      {/* Its rank among the plans listed (1 Nov 2026): #27 when 26 are cheaper. */}
      <span className={r.billRank} title={`${beatBill} of ${listed.length} cheaper`}>#{beatBill + 1}</span>
      <span className={r.billPin}><Icon name="receipt" size={15} /> {haveBill ? youName : "The default offer"}</span>
      <b>{fmtCurrency(bench * k)} <small>{perLabel}</small></b>
      <span className={r.billMarkNote}>
        {billAt === 0
          ? haveBill ? "Every plan below costs more than you pay now" : "Every plan below costs more than the default offer"
          : billAt === -1
            ? haveBill ? "Every plan above is cheaper than your bill" : "Every plan above is cheaper than the default offer"
            : haveBill ? "Plans above are cheaper than your bill, plans below cost more" : "Plans above are cheaper than the default offer"}
      </span>
    </div>
  );
  // Scroll down to the marker, then make it pulse once it lands.
  const jumpToBill = () => {
    // Below the rows on show (1 Nov 2026): open the list down to it first, so it sits in the list, not under it.
    if (!locked && beatBill > shownRows.length) {
      setRowCount(Math.min(listRows.length, beatBill));
      window.setTimeout(flashBill, 60);
      return;
    }
    flashBill();
  };
  const flashBill = () => {
    const el = typeof document !== "undefined" ? document.getElementById("your-bill-mark") : null;
    if (!el) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    el.classList.remove(r.billMarkFlash);
    void el.offsetWidth; // restart the animation on a second tap
    el.classList.add(r.billMarkFlash);
    el.focus({ preventScroll: true });
    window.setTimeout(() => el.classList.remove(r.billMarkFlash), 2600);
  };
  // What the check knows about this home: sent to checkout, and to a member's record when they save a check.
  const subscribeProfile: SubscribeProfile = {
    distributor,
    billingDays: days,
    usageMode: useEst || useAvg ? "detailed" : mode,
    peak: usagePeak,
    shoulder: usageShoulder,
    offpeak: usageOffpeak,
    anytime: usageAnytime,
    cl: clKwh,
    baselineTotal: top ? top.total : null,
    baselineRetailer: top ? top.plan[0] : null,
    baselinePlanName: top ? top.plan[2] : null,
    // Only a real bill (typed, read, or priced from their rates) counts
    // as "what you pay now"; never the default offer.
    referenceTotal: haveBill ? bench : null,
    customerName,
    address,
    suburb,
    postcode,
    hasSolar: hasSolarEff,
    solarExportKwh,
    demandKw: usage.demandKw ?? null,
    // Always sent: the EV answer decides which plans they're shown. Flagged
    // when the questions weren't asked (a bill check), so the dashboard
    // doesn't show default answers as theirs.
    homeProfile: { ...profile, answered: usageSource === "estimate" } as unknown as Record<string, unknown>,
    nmi: nmiStatus.status === "network" ? nmiRaw.replace(/\s+/g, "").toUpperCase() : null,
    currentRates: myRates,
    billCheck: billCheck ? forStorage(billCheck) : null,
    priceType: ratesForm.priceType === "unsure" ? null : ratesForm.priceType,
    priceFixedUntil: ratesForm.priceType === "fixed" && ratesForm.fixedUntil ? ratesForm.fixedUntil : null,
    discountEndsAt: ratesForm.discountEnds || null,
    currentPlanName: ratesForm.planName || null,
    currentRetailer,
    periodEnd: haveBill && lastBill?.periodEnd ? lastBill.periodEnd : null,
    segment: isBiz ? "business" : "home",
  };

  // The questions about the home: on the one-page questions they sit inside
  // "Estimate from my home" (or, optional, under "Enter the kWh from my bill").
  const homeBasics = (
    <>
            <div className={s2.grid}>
              <div>
                <span className={s2.label}>People living here</span>
                <Choice
                  value={profile.people}
                  onChange={(v) => patchProfile({ people: v })}
                  options={[1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: n === 6 ? "6+" : String(n) }))}
                />
              </div>
              <div>
                <span className={s2.label}>Tariff on your bill</span>
                <Choice
                  value={profile.tariff ?? "unsure"}
                  onChange={(v) => patchProfile({ tariff: v })}
                  options={[
                    { value: "unsure", label: "Not sure" },
                    { value: "single", label: "Single rate" },
                    { value: "tou", label: "Time of use" },
                  ]}
                />
                <span className={s2.hint}>Not sure? We compare single-rate plans, which any meter can be on.</span>
              </div>
              <div>
                <span className={s2.label}>Home during the day?</span>
                <Choice
                  value={profile.daytimeHome}
                  onChange={(v) => patchProfile({ daytimeHome: v })}
                  options={[
                    { value: "away", label: "Mostly out" },
                    { value: "some", label: "Some days" },
                    { value: "home", label: "Most days" },
                  ]}
                />
              </div>
              <div>
                <span className={s2.label}>Heating</span>
                <Choice
                  value={profile.heating}
                  onChange={(v) => patchProfile({ heating: v })}
                  options={[
                    { value: "gas_none", label: "Gas or none" },
                    { value: "reverse_cycle", label: "Split system" },
                    { value: "resistive", label: "Electric heaters" },
                  ]}
                />
              </div>
              <div>
                <span className={s2.label}>Hot water</span>
                <Choice
                  value={profile.hotWater === "electric_controlled" ? "electric_general" : profile.hotWater}
                  onChange={(v) => patchProfile({ hotWater: v === "electric_general" && profile.hotWater === "electric_controlled" ? "electric_controlled" : v })}
                  options={[
                    { value: "gas_solar", label: "Gas or solar" },
                    { value: "electric_general", label: "Electric" },
                    { value: "heat_pump", label: "Heat pump" },
                  ]}
                />
                {(profile.hotWater === "electric_general" || profile.hotWater === "electric_controlled") && (
                  <div className={s2.follow}>
                    <span className={s2.followLabel}>On a separate off-peak meter?</span>
                    <Choice
                      value={profile.hotWater}
                      onChange={(v) => patchProfile({ hotWater: v })}
                      options={[
                        { value: "electric_controlled", label: "Yes" },
                        { value: "electric_general", label: "No or not sure" },
                      ]}
                    />
                    <span className={s2.followHint}>If it is, your bill has a &ldquo;controlled load&rdquo; line.</span>
                  </div>
                )}
              </div>
            </div>

    </>
  );
  const homeExtras = (
    <>
            <div className={s2.extrasWrap}>
              <span className={s2.label}>Do you have any of these? <span className={s2.labelSoft}>Tap all that apply</span></span>
              <div className={s2.extras}>
                {([
                  ["cooling", "snow", "Air-con for cooling"],
                  ["pool", "waves", "Pool or spa"],
                  ["ev", "car", "Electric car"],
                  ["hasSolar", "sun", "Solar panels"],
                ] as const).map(([key, icon, label]) => {
                  const on = profile[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={on}
                      className={on ? s2.tileOn : s2.tile}
                      onClick={() => patchProfile({ [key]: !on } as Partial<HomeProfile>)}
                    >
                      <span className={s2.tileIcon}><Icon name={icon} size={26} /></span>
                      <span className={s2.tileText}>{label}</span>
                      {on && <span className={s2.tick}><Icon name="check" size={14} /></span>}
                    </button>
                  );
                })}
              </div>

              {profile.ev && (
                <div className={s2.follow}>
                  <span className={s2.followLabel}>When do you charge the car?</span>
                  <Choice
                    value={profile.evCharging}
                    onChange={(v) => patchProfile({ evCharging: v })}
                    options={[
                      { value: "overnight", label: "Mostly overnight" },
                      { value: "anytime", label: "Whenever" },
                    ]}
                  />
                  <span className={s2.followHint}>We&apos;ll also show plans with cheap overnight charging.</span>
                </div>
              )}
              {profile.hasSolar && (
                <div className={s1.solar}>
                  {profile.solarInput === "panels" ? (
                    <>
                      <label className={s1.solarLabel} htmlFor="solarPanels">How many panels are on your roof?</label>
                      <div className={s1.stepper}>
                        <button type="button" aria-label="One fewer panel" onClick={() => { setSolarGuess(false); patchProfile({ solarPanels: Math.max(1, profile.solarPanels - 1) }); }}>−</button>
                        <input
                          id="solarPanels"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={100}
                          value={profile.solarPanels || ""}
                          onChange={(e) => { setSolarGuess(false); patchProfile({ solarPanels: Math.min(100, Math.max(0, parseInt(e.target.value, 10) || 0)) }); }}
                        />
                        <button type="button" aria-label="One more panel" onClick={() => { setSolarGuess(false); patchProfile({ solarPanels: Math.min(100, profile.solarPanels + 1) }); }}>+</button>
                        <span>panels</span>
                        {/* Not sure (1 Nov 2026): a typical Victorian home system. "When were they put in" is no longer asked. */}
                        <button
                          type="button"
                          className={`${s1.unsureBtn} ${solarGuess ? s1.unsureOn : ""}`}
                          aria-pressed={solarGuess}
                          onClick={() => { setSolarGuess(true); patchProfile({ solarPanels: DEFAULT_PROFILE.solarPanels, solarAge: "unsure" }); }}
                        >
                          Not sure
                        </button>
                      </div>
                      <span className={s1.qHint}>Count them from the street or on Google Maps&apos; satellite view. Close enough is fine.</span>
                      <p className={s1.solarSum}>
                        {solarGuess ? <>We&apos;ll use a typical home system, about <b>{profile.solarKw} kW</b>. Your bill&apos;s &ldquo;sent to the grid&rdquo; figure sharpens it.</> : profile.solarPanels > 0 ? <>That&apos;s about <b>{profile.solarKw} kW</b> of solar.</> : <>Enter how many panels you have.</>}{" "}
                        <button type="button" className={s1.linkBtn} onClick={() => patchProfile({ solarInput: "kw" })}>I know the system size</button>
                      </p>
                    </>
                  ) : (
                    <>
                      <label className={s1.solarLabel} htmlFor="solarKw">System size (kW)</label>
                      <div className={s1.stepper}>
                        <input
                          id="solarKw"
                          type="number"
                          min={0.5}
                          step={0.1}
                          value={profile.solarKw}
                          onChange={(e) => patchProfile({ solarKw: Math.max(0, parseFloat(e.target.value) || 0) })}
                        />
                        <span>kW</span>
                      </div>
                      <span className={s1.qHint}>It&apos;s on the installer&apos;s paperwork or the inverter app.</span>
                      <p className={s1.solarSum}>
                        <button type="button" className={s1.linkBtn} onClick={() => patchProfile({ solarInput: "panels" })}>Count my panels instead</button>
                      </p>
                    </>
                  )}
                  <div className={s1.solarBill}>
                    <span className={s1.solarLabel}>From your bill <span className={s1.opt}>(optional, but it sharpens the answer)</span></span>
                    <div className={s1.solarBillRow}>
                      <label>
                        <span>Solar sent to the grid</span>
                        <span className={s1.unitIn}>
                          <input type="number" inputMode="decimal" min={0} placeholder="e.g. 160" value={solarExportRaw} onChange={(e) => setSolarExportRaw(e.target.value)} />
                          kWh
                        </span>
                      </label>
                      <label>
                        <span>What you&apos;re paid now for solar you send out (feed-in tariff)</span>
                        <span className={s1.unitIn}>
                          <input type="number" inputMode="decimal" min={0} step={0.01} placeholder="e.g. 3.3" value={ratesForm.fit} onChange={(e) => patchRates({ fit: e.target.value })} />
                          c/kWh
                        </span>
                      </label>
                    </div>
                    <span className={s1.qHint}>
                      Look for a &ldquo;solar credit&rdquo;, &ldquo;feed-in&rdquo; or &ldquo;export&rdquo; line on your bill. The kWh is for the whole bill ({days} days).
                    </span>
                    {(() => {
                      const best = bestFitOn(distributor);
                      const yours = parseFloat(ratesForm.fit);
                      const exp = typedSolarExport > 0 ? typedSolarExport : est.solarExportKwh;
                      if (!best || !(yours >= 0) || ratesForm.fit.trim() === "") return null;
                      const gap = (best.rate - yours / 100) * exp;
                      return best.rate * 100 > yours + 0.05 ? (
                        <p className={s1.fitTip}>
                          You get {yours.toLocaleString("en-AU", { maximumFractionDigits: 2 })}c. The best feed-in in your area pays up to {(best.rate * 100).toLocaleString("en-AU", { maximumFractionDigits: 2 })}c
                          {exp > 0 && gap >= 1 ? <>: on {Math.round(exp).toLocaleString("en-AU")} kWh that&apos;s up to <b>{fmtCurrency(gap)} more a bill</b></> : null}. Some plans pay their top rate only on the first few kWh a day, and your results weigh feed-in against each plan&apos;s other prices.
                        </p>
                      ) : (
                        <p className={s1.fitTip}>Your feed-in is as good as any plan on {distributor}.</p>
                      );
                    })()}
                  </div>
                  <span className={styles.unitNote}>We use each plan&apos;s real feed-in rate ({totalWithSolarFit()} of {PLAN_COUNT} publish one).</span>
                </div>
              )}
            </div>
    </>
  );
  const homeQuestions = (
    <>
      {homeBasics}
      {homeExtras}
    </>
  );

  return (
    <>
      <SiteHeader active="check" />

      <div className={styles.wrap}>
        {stage === "input" && <SourceBanner />}
        {/* 21 Dec 2026 (Phil: the home and business checks looked the same): one switch at the top says
            which check this is and swaps to the other. Past the first screen (a bill has been read, later
            questions, the result) a business check carries a plain "Business check" label instead, so
            nothing changes under the customer. */}
        {segSwitchOn ? (
          <div className={styles.segSwitch} role="group" aria-label="What are you checking?">
            <button type="button" aria-pressed={!isBiz} className={!isBiz ? styles.segOn : undefined} onClick={() => { if (isBiz) setPropertyType("home"); }}>
              <Icon name="home" size={16} /> Home
            </button>
            <button
              type="button"
              aria-pressed={isBiz}
              className={isBiz ? styles.segOn : undefined}
              onClick={() => { if (!isBiz) { setPropertyType("business"); if (entry === "wizard") pickBiz(bizPick); } }}
            >
              <Icon name="store" size={16} /> Business
            </button>
          </div>
        ) : isBiz ? (
          <span className={styles.bizTag}><Icon name="store" size={14} /> Business check</span>
        ) : null}
        {billFlag && (
          <div className={s1.stop} role="status">
            {billFlag === "embedded" ? (
              <>
                <b>This bill looks like it&apos;s from an embedded network</b>
                <p>
                  Your power seems to come through your building&apos;s own network, so your price is set by its operator and the market plans we compare
                  don&apos;t apply. If your bill is actually from a normal retailer, carry on.
                </p>
              </>
            ) : billFlag === "business" ? (
              <>
                <b>This looks like a business bill</b>
                <p>
                  It shows a business account or a demand charge. Business plans are priced differently from home plans, so we&apos;ll compare it
                  against Victoria&apos;s small business plans. If this is your home, say so and we&apos;ll use home plans.
                </p>
              </>
            ) : isBiz ? (
              <>
                <b>That&apos;s a lot of electricity for a small business</b>
                <p>
                  This bill works out at over {(SMALL_CUSTOMER_KWH_PER_YEAR / 1000).toLocaleString("en-AU")} MWh a year, which Victoria treats as a large
                  customer. Retailers usually quote large sites directly, so the published plans we compare may not be open to you: treat the
                  result as a guide. If the reading is right, carry on.
                </p>
              </>
            ) : (
              <>
                <b>That&apos;s a lot of electricity for a home</b>
                <p>
                  This bill works out at over {(SMALL_CUSTOMER_KWH_PER_YEAR / 1000).toLocaleString("en-AU")} MWh a year, which Victoria treats as a large
                  (business) customer. If it&apos;s a business, we&apos;ll compare business plans instead. If this is your home and the reading is right, carry on.
                </p>
              </>
            )}
            <div className={styles.choiceRow}>
              {billFlag === "business" || (billFlag === "large" && !isBiz) ? (
                <>
                  {/* Dec 2026: a business bill goes on to business plans. */}
                  <button type="button" className={styles.choiceBtn} onClick={() => { setPropertyType("business"); setBillFlag(null); }}>
                    It&apos;s a business: compare business plans
                  </button>
                  <button type="button" className={styles.choiceBtn} onClick={() => { setBillFlag(null); setPropertyType("home"); }}>
                    It&apos;s my home, carry on
                  </button>
                </>
              ) : billFlag === "large" ? (
                <button type="button" className={styles.choiceBtn} onClick={() => setBillFlag(null)}>Carry on</button>
              ) : (
                <>
                  <button type="button" className={styles.choiceBtn} onClick={() => { setBillFlag(null); setPropertyType("home"); }}>
                    A normal retailer bills me, carry on
                  </button>
                  <button
                    type="button"
                    className={styles.choiceBtn}
                    onClick={() => { setPropertyType("embedded"); setBillFlag(null); setEntry("wizard"); setInputStep(1); setStage("input"); scrollToTop(); }}
                  >
                    Yes, the building bills me
                  </button>
                </>
              )}
            </div>
          </div>
        )}
        {stage === "input" && (
          <>
            {restored && entry === "wizard" && (
              <div className={styles.restoredBar}>
                <span>We&apos;ve filled in your last answers.</span>
                <button type="button" onClick={startFresh}>Start fresh</button>
              </div>
            )}
        {entry !== "snap" && (!onePage || qp === qPages[0]) && (
        <section className={`${styles.hero} ${onePage ? uc.heroSlim : ""}`}>
          {!onePage && <span className={styles.residentialTag}>{isBiz ? "Victorian small business" : "Victorian homes · NSW, SA, QLD coming"}</span>}
          <h1>{entry === "read" ? "Here's what we read" : isBiz ? (onePage ? "Check your business power plan" : "Check your business plan") : onePage ? "Check your power plan" : "Check your plan"}</h1>
          <p className={styles.lede}>
            {entry === "read" ? (
              <>Have a quick look, then see your result.</>
            ) : isBiz ? (
              // The gas check is for homes. Business gas isn't checked yet, so a business goes to the waitlist.
              <>{onePage ? null : "Or skip the questions: a photo of your bill does it all. "}Business gas isn&apos;t checked yet. <Link href="/business#biz-gas">Join the waitlist</Link>.</>
            ) : onePage ? (
              <>Gas instead? <Link href="/gas">Check gas</Link>.</>
            ) : (
              <>Or skip the questions: a photo of your bill does it all. Gas bill? <Link href="/gas">Check gas</Link>.</>
            )}
          </p>
        </section>
        )}

        {entry === "snap" && gasPagePrompt && lastBill && (
          <div className={snap.readCard}>
            <div className={snap.readHead}>
              <span className={snap.readTick} aria-hidden="true">✓</span>
              {lastBill.retailerName ? `Got the front of your ${lastBill.retailerName} gas bill` : "Got the front of your gas bill"}
            </div>
            <BillPagePrompt bill={lastBill} pages={billPages} onApply={handleBillExtracted} typeItIn={<>Or <Link href="/gas">type your gas usage in on the gas check</Link>.</>} />
          </div>
        )}
        {entry === "snap" && (
          <>
            <BillPhotoUpload variant="hero" onApply={handleBillExtracted} business={isBiz}>
              {restored && (hadResult && networkKnown && (usageSource !== "bill" || usagePeak + usageShoulder + usageOffpeak + usageAnytime > 0) ? (
                <button type="button" className={`${snap.otherBtn} ${snap.otherOn}`} onClick={() => { setEntry("wizard"); setStage("results"); scrollToTop(); }}>
                  See your last result <small>saved on this device</small>
                </button>
              ) : (
                <button type="button" className={`${snap.otherBtn} ${snap.otherOn}`} onClick={() => { setEntry("wizard"); scrollToTop(); }}>
                  Continue your last check <small>saved on this device</small>
                </button>
              ))}
              {/* 2 Nov 2026: one card for "no photo": estimate, or type the numbers in. */}
              <div className={snap.otherCombo}>
                {/* 21 Dec 2026: a business with no bill goes to the business usage page (a typical small business,
                    or its own kWh), the same page the business page links to. The home questions don't price a business. */}
                <button type="button" className={snap.otherMain} onClick={() => { if (isBiz) { pickBiz(bizPick); setQp(2); } else { setUsageSource("estimate"); setInputStep(1); } setEntry("wizard"); scrollToTop(); }}>
                  <Icon name={isBiz ? "store" : "home"} size={18} /> No bill handy? <small>{isBiz ? "Start with your usage" : "Estimate from a few questions"}</small>
                </button>
                <button type="button" className={snap.otherSub} onClick={() => { setUsageSource("bill"); setInputStep(1); setEntry("wizard"); scrollToTop(); }}>
                  Or type in the numbers from your bill →
                </button>
              </div>
            </BillPhotoUpload>
          </>
        )}

        {entry === "read" && (
          <div className={snap.readCard}>
            <div className={snap.readHead}>
              <span className={snap.readTick} aria-hidden="true">✓</span>
              {scanBanner?.retailer ? `Got it: your ${scanBanner.retailer} bill` : "Got it: we've read your bill"}
            </div>
            <BillExplainer
              f={{
                retailer: scanBanner?.retailer ?? (currentRetailer || null),
                planName: ratesForm.planName || null,
                days,
                anytime: usageAnytime,
                peak: usagePeak,
                shoulder: usageShoulder,
                offpeak: usageOffpeak,
                cl: clKwh,
                solarExportKwh,
                rates: myRates,
                total: typedBill !== null && !Number.isNaN(typedBill) ? typedBill : null,
                distributor,
              }}
              plans={isBiz ? planList : undefined}
            />
            <p className={snap.readSub}><b>The numbers we read.</b> If anything looks wrong, change it before we work it out.</p>
            <dl className={snap.facts}>
              <div className={snap.fact}>
                <dt>Power network</dt>
                <dd>
                  {distributor}{postcode ? ` · ${postcode}` : ""}
                  <span className={snap.factNote}>The poles and wires in your area, not your retailer. It decides which plans you can get.</span>
                </dd>
              </div>
              <div className={snap.fact}><dt>Bill period</dt><dd>{days} days</dd></div>
              <div className={snap.fact}>
                <dt>Electricity used</dt>
                <dd>{Math.round(usageAnytime + usagePeak + usageShoulder + usageOffpeak).toLocaleString("en-AU")} kWh{mode === "detailed" ? " (by time of day)" : ""}</dd>
              </div>
              <div className={snap.fact}>
                <dt>{billDue !== null ? "This bill's charges" : "Bill total"}</dt>
                <dd>
                  {typedBill !== null && !Number.isNaN(typedBill) ? fmtCurrency(typedBill) : "Not found"}
                  {billDue !== null && typedBill !== null && !Number.isNaN(typedBill) && (
                    <span className={snap.factNote}>
                      {billDue > typedBill
                        ? `The amount due is ${fmtCurrency(billDue)}: it includes ${fmtCurrency(billDue - typedBill)} from an earlier bill, which we leave out.`
                        : `The amount due is ${fmtCurrency(billDue)} after a payment or credit. We use this bill's charges.`}
                    </span>
                  )}
                </dd>
              </div>
              {clKwh > 0 && <div className={snap.fact}><dt>Hot-water meter</dt><dd>{Math.round(clKwh).toLocaleString("en-AU")} kWh</dd></div>}
              {solarExportKwh > 0 && <div className={snap.fact}><dt>Solar sent to grid</dt><dd>{Math.round(solarExportKwh).toLocaleString("en-AU")} kWh</dd></div>}
              <div className={`${snap.fact} ${snap.factWide}`}>
                <dt>Your rates</dt>
                <dd>
                  {myRates
                    ? [
                        myRates.anytime !== null ? fmtRateCents(myRates.anytime) : null,
                        myRates.peak !== null ? "peak " + fmtRateCents(myRates.peak) : null,
                        myRates.offpeak !== null ? "off-peak " + fmtRateCents(myRates.offpeak) : null,
                        myRates.supply !== null ? fmtRatePerDay(myRates.supply) + " supply" : null,
                        myRates.solarFit !== null ? fmtRateCents(myRates.solarFit) + " solar feed-in" : null,
                      ].filter(Boolean).join(" · ")
                    : "Not found, so we'll use your bill total"}
                  {myRates && ratesForm.planName ? <span className={snap.factNote}>{ratesForm.planName}{ratesForm.priceType !== "unsure" ? ` · ${ratesForm.priceType}` : ""}</span> : null}
                </dd>
              </div>
            </dl>
            {scanBanner && scanBanner.warnings.length > 0 && (
              <div className={snap.readWarn}>
                <b>Worth a check:</b>
                <ul>{scanBanner.warnings.map((m, i) => <li key={i}>{m}</li>)}</ul>
              </div>
            )}
            <BillPagePrompt bill={lastBill} pages={billPages} onApply={handleBillExtracted} typeItIn={<>Or type them in: <b>Check or change what we read</b>, below.</>} />
            <button type="button" className={snap.readGo} disabled={!!billFlag} onClick={() => { setStage("results"); scrollToTop(); }}>
              See my result →
            </button>
            <button type="button" className={snap.readEdit} onClick={() => { setEntry("wizard"); setInputStep(3); scrollToTop(); }}>
              Check or change what we read
            </button>
            <NoCalls center />
          </div>
        )}

        {entry === "wizard" && (
          <>
        {/* 14 Nov 2026 (Phil): on the simple page the photo is an option under "Enter my usage" instead. */}
        {!scanBanner && !onePage && <BillPhotoUpload variant="strip" onApply={handleBillExtracted} />}
        {scanBanner && (
          <div className={styles.scanBanner}>
            <div className={styles.scanBannerHead}>
              <span>
                {scanBanner.retailer
                  ? `Read your ${scanBanner.retailer} bill — we've filled in what we could below.`
                  : "We've filled in what we could read from your bill below."}
              </span>
              <button type="button" className={styles.scanBannerClose} onClick={() => setScanBanner(null)} aria-label="Dismiss">
                ×
              </button>
            </div>
            {scanBanner.warnings.length > 0 && (
              <ul className={styles.scanBannerWarnings}>
                {scanBanner.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
            <BillPagePrompt bill={lastBill} pages={billPages} onApply={handleBillExtracted} typeItIn={<>Or type them in below: your usage and billing period are in step 3.</>} />
          </div>
        )}

        {onePage && (
          <div className={uc.progress} aria-label={`Step ${qIdx + 1} of ${qPages.length}: ${Q_TITLES[qp]}`}>
            <div className={uc.progressText}>
              <span>Step {qIdx + 1} of {qPages.length}</span>
              <b>{Q_TITLES[qp]}</b>
            </div>
            <div className={uc.progressBar} aria-hidden="true">
              {qPages.map((n, i) => <i key={n} className={i < qIdx ? uc.segDone : i === qIdx ? uc.segOn : ""} />)}
            </div>
          </div>
        )}
        {!onePage && <div className={styles.wizardSteps}>
          {INPUT_STEPS.map((n, idx) => (
            <div className={styles.wizardStepItem} key={n}>
              <div className={styles.wizardDotGroup}>
                <span
                  className={`${styles.wizardDot} ${
                    n === inputStep ? styles.wizardDotActive : n < inputStep ? styles.wizardDotDone : ""
                  }`}
                >
                  {n < inputStep ? "✓" : n}
                </span>
                <span className={`${styles.wizardDotLabel} ${n === inputStep ? styles.wizardDotLabelActive : ""}`}>
                  {INPUT_STEP_LABELS[n]}
                </span>
              </div>
              {idx < INPUT_STEPS.length - 1 && <span className={styles.wizardDotLine} />}
            </div>
          ))}
        </div>}

        <div key={onePage ? `q${qp}` : "wizard"} className={onePage ? (qDir === "fwd" ? uc.pageFwd : uc.pageBack) : undefined}>
        {(onePage ? qp === 1 : inputStep === 1) && (
          <div className={styles.card}>
            <div className={styles.stepHead}>
              <div className={styles.stepIcon}>
                <IconHome />
              </div>
              <div className={styles.stepHeadText}>
                <div className={styles.stepLabel}>
                  <span className={styles.stepNum}>{onePage ? qIdx + 1 : 1}</span> {onePage ? "Last thing: where do you live?" : "Where do you live?"}
                </div>
                <span className={styles.stepSub}>Your postcode tells us your power network, which decides the prices you can get.</span>
              </div>
            </div>
            {/* 1. What kind of property: Utilo compares homes on their own account. */}
            <div className={`${s1.q} ${s1.qFirst}`}>
              <span className={s1.qLabel}>What are you checking?</span>
              {/* 14 Nov 2026 (Phil): three simple square tiles. */}
              <div className={s1.tiles}>
                {([
                  ["home", "home", "Home", "House or unit"],
                  ["embedded", "building", "Apartment", "Billed by the building"],
                  ["business", "store", "Business", "Shop, office or café"],
                ] as [PropertyType, "home" | "building" | "store", string, string][]).map(([v, ic, t, d]) => (
                  <button key={v} type="button" aria-pressed={propertyType === v} className={`${s1.tile} ${propertyType === v ? s1.tileOn : ""}`} onClick={() => setPropertyType(v)}>
                    <span className={s1.tileIcon} aria-hidden="true"><Icon name={ic} size={26} /></span>
                    <b>{t}</b>
                    <span>{d}</span>
                  </button>
                ))}
              </div>
            </div>

            {propertyType === "embedded" ? (
              <div className={s1.stop}>
                <b>We can&apos;t compare embedded networks yet</b>
                <p>
                  In an embedded network, the building&apos;s operator buys power in bulk and sets your price, so the market plans we compare
                  don&apos;t apply. If your bill comes from a normal retailer (such as AGL, Origin or Red Energy), choose <b>Home</b> instead: most
                  apartments are fine. Want to know when we cover embedded networks?
                </p>
                <NotifyMe label="Embedded network" postcode={postcode} />
              </div>
            ) : (
              <>
            <div className={`${styles.fieldGrid} ${styles.mt16}`}>
              {showWho && <div className={styles.field}>
                <label htmlFor="custName">
                  First name <span className={styles.unitNote}>(optional, so we can say hi)</span>
                </label>
                <input id="custName" type="text" placeholder="Jane" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
              </div>}
              <div className={styles.field}>
                <label htmlFor="postcode">Postcode</label>
                <input id="postcode" type="text" inputMode="numeric" maxLength={4} placeholder="3121" value={postcode} onChange={(e) => applyPostcode(e.target.value)} />
              </div>
            </div>
            {/* Questions page 1 (1 Nov 2026): just the postcode. Name and street come from the bill or at checkout
                (shown here only to check what a bill gave us); the suburb only shows when the postcode spans two networks. */}
            {(showWho || loc.status === "needSuburb" || loc.status === "mismatch") && <div className={styles.fieldGrid}>
              {showWho && <div className={styles.field}>
                <label htmlFor="address">
                  Street address <span className={styles.unitNote}>(optional)</span>
                </label>
                <input id="address" type="text" placeholder="12 Smith Street" value={address} onChange={(e) => { setAddress(e.target.value); setAddressHintOff(false); }} />
              </div>}
              <div className={styles.field}>
                <label htmlFor="suburb">Suburb</label>
                {localities && locSuburbs.length > 0 && !suburbNotListed && (!suburb.trim() || suburbListed) ? (
                  <select
                    id="suburb"
                    className={s1.select}
                    value={suburbListed}
                    onChange={(e) => {
                      if (e.target.value === "__other") { setSuburbNotListed(true); setSuburb(""); }
                      else setSuburb(e.target.value);
                    }}
                  >
                    <option value="" disabled>{locSuburbs.length === 1 ? locSuburbs[0] : `Pick from ${locSuburbs.length} suburbs in ${postcode}`}</option>
                    {locSuburbs.map((x) => <option key={x} value={x}>{x}</option>)}
                    <option value="__other">My suburb isn&apos;t listed</option>
                  </select>
                ) : (
                  <input
                    id="suburb"
                    type="text"
                    placeholder={localities && postcode.length < 4 ? "Enter your postcode first" : "Richmond"}
                    disabled={!!localities && postcode.length < 4 && !suburb}
                    value={suburb}
                    onChange={(e) => setSuburb(e.target.value)}
                  />
                )}
              </div>
            </div>}

            {loc.status === "mismatch" && (
              <div className={s1.check}>
                <b>{suburb} is in postcode {loc.suburbPostcodes.join(" or ")}, not {postcode}.</b> The postcode decides your network and prices, so it needs to match.{" "}
                {loc.suburbPostcodes.slice(0, 3).map((pc) => (
                  <button key={pc} type="button" onClick={() => { applyPostcode(pc); setSuburbNotListed(false); }}>
                    Use {pc}
                  </button>
                ))}
                {" · "}
                <button type="button" onClick={() => { setSuburb(""); setSuburbNotListed(false); }}>Pick a suburb in {postcode}</button>
              </div>
            )}
            {loc.status === "unknown" && (
              <div className={s1.check}>
                {nonVic ? (
                  <><b>{postcode} is outside Victoria.</b> Utilo checks Victorian homes for now. <Link href="/#waitlist">Leave your email</Link> and we&apos;ll tell you when your state opens.</>
                ) : (
                  <><b>We can&apos;t find postcode {postcode} in Victoria.</b> Check the postcode on your bill or a letter to your home.</>
                )}
              </div>
            )}
            {loc.status === "poBox" && (
              <div className={s1.check}>
                <b>{postcode} is a PO Box postcode.</b> Use the postcode of the home&apos;s street address, as it shows on your power bill.
              </div>
            )}

            {addressNote === "business" && (
              <div className={s1.hint}>
                This looks like a business address. Utilo compares home plans for now.{" "}
                <button type="button" onClick={() => setPropertyType("business")}>It&apos;s a business</button> ·{" "}
                <button type="button" onClick={() => setAddressHintOff(true)}>It&apos;s my home</button>
              </div>
            )}
            {addressNote === "apartment" && (
              <div className={s1.hint}>
                A unit? If it&apos;s a factory, warehouse or shop unit, it&apos;s a business. If it&apos;s an apartment, check who sends your power bill: a normal
                retailer is fine, but if it&apos;s the building, strata or an embedded network company we can&apos;t compare it yet.{" "}
                <button type="button" onClick={() => setAddressHintOff(true)}>It&apos;s my home, a retailer bills me</button> ·{" "}
                <button type="button" onClick={() => setPropertyType("business")}>It&apos;s a business unit</button> ·{" "}
                <button type="button" onClick={() => setPropertyType("embedded")}>The building bills me</button>
              </div>
            )}

            {nonVic && (
              <div className={styles.mt16}>
                <div className={styles.unlockHint}>
                  Utilo only covers Victoria for now, so we can&apos;t price plans for {postcode} yet. NSW, SA and QLD are next. Leave your email
                  and we&apos;ll tell you when we reach you.
                </div>
                <StateWaitlist compact />
              </div>
            )}

            {/* 2. Retailer first: customers know who they pay, not their network. */}
            <div className={s1.q}>
              <label className={s1.qLabel} htmlFor="currentRetailer">Who do you pay for electricity now? <span className={s1.opt}>(optional)</span></label>
              <select
                id="currentRetailer"
                className={`${s1.select} ${s1.retailerSelect}`}
                value={currentRetailer}
                onChange={(e) => setCurrentRetailer(e.target.value)}
              >
                <option value="">Choose your retailer (it&apos;s on your bill)</option>
                {/* A retailer read off a bill that we don't track still shows as chosen. */}
                {currentRetailer && !RETAILERS.includes(currentRetailer) && <option value={currentRetailer}>{currentRetailer}</option>}
                {RETAILERS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              <span className={s1.qHint}>We&apos;ll also show their best plan for you, in case you&apos;d rather stay.</span>
              {currentRetailer && (
                <div className={`${styles.accuracyNote} ${styles.mt16}`}>
                  <b>Heads up:</b> knowing your retailer doesn&apos;t tell us which {currentRetailer} plan you&apos;re on or what you pay. Many people are on
                  older plans that cost more than the retailer&apos;s current offers. For an exact answer, snap your bill (or a screenshot from the{" "}
                  {currentRetailer} app) at the top of this page, or type your rates in step 3.
                </div>
              )}
            </div>

            {/* 3. Network: worked out for them from the postcode or meter number.
                Only asked when we can't tell (members can change it on My home). */}
            {!nonVic && (!networkKnown || showNetworkPicker) && (
              <div className={s1.q}>
                <span className={s1.qLabel}>Your electricity network</span>
                {networkKnown ? (
                  <div className={s1.network}>
                    <div>
                      <b>{distributor}</b>
                      <small>
                        {networkFrom === "nmi"
                          ? "From your meter number (NMI), so it's exact."
                          : networkFrom === "bill"
                            ? "Read from your bill."
                            : networkFrom === "postcode"
                              ? `Worked out from postcode ${postcode}. Your bill lists it as "Distributor" if you want to check.`
                              : "Picked by you."}
                      </small>
                    </div>
                    <button type="button" className={s1.linkBtn} onClick={() => setShowNetworkPicker((v) => !v)}>
                      {showNetworkPicker ? "Done" : "Change"}
                    </button>
                  </div>
                ) : (
                  <div className={s1.hint}>
                    {postcode.length === 4
                      ? `We can't tell the network from postcode ${postcode} alone, because some areas are split between two. `
                      : "Enter your postcode and we'll work out your network. "}
                    {postcode.length === 4 && <>Enter your meter number (NMI) from your bill, or pick the network below.</>}
                  </div>
                )}
                {(showNetworkPicker || (!networkKnown && postcode.length === 4)) && (
                  <div className={s1.picker}>
                    <div className={s1.nmiRow}>
                      <label className={s1.srOnly} htmlFor="nmi">Meter number (NMI)</label>
                      <input id="nmi" type="text" inputMode="numeric" placeholder="Meter number (NMI), e.g. 6203 1234 567" value={nmiRaw} onChange={(e) => applyNmi(e.target.value)} />
                      {nmiStatus.status === "network" && <span className={s1.nmiOk}>That&apos;s {nmiStatus.network}</span>}
                      {nmiStatus.status === "notVictorian" && (
                        <span className={s1.nmiWarn}>
                          That meter number isn&apos;t on a Victorian network. It may be an embedded network, which we can&apos;t compare yet.
                        </span>
                      )}
                    </div>
                    <span className={s1.qHint}>The NMI is a 10 or 11 digit number near the top of your bill.</span>
                    <div className={`${styles.distGrid} ${styles.mt16}`}>
                      {DISTRIBUTORS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          className={`${styles.distBtn} ${d === distributor && networkKnown ? styles.distBtnActive : ""}`}
                          onClick={() => {
                            setDistributor(d);
                            setNetworkFrom("manual");
                            setShowNetworkPicker(false);
                          }}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                    <span className={s1.qHint}>The network owns the poles and wires. You can&apos;t choose it, but it changes prices.</span>
                  </div>
                )}
              </div>
            )}
              </>
            )}
          </div>
        )}

        {(onePage ? propertyType !== "embedded" && !nonVic && qp >= 2 && qp <= 4 : inputStep === 2) && (
          <div className={styles.card}>
            {onePage && qp === 2 ? (
              <h2 className={uc.plainHead}>{isBiz ? "No bill? How much power does your business use?" : "No bill? How much power do you use?"}</h2>
            ) : (
            <div className={styles.stepHead}>
              <div className={`${styles.stepIcon} ${styles.stepIconTeal}`}>
                <IconPeople />
              </div>
              <div className={styles.stepHeadText}>
                <div className={styles.stepLabel}>
                  <span className={styles.stepNum}>{onePage ? qIdx + 1 : 2}</span> {!onePage ? "About your home" : qp === 2 ? "How much power you use" : qp === 3 ? "About your home" : "Anything else at home?"}
                </div>
                <span className={styles.stepSub}>{!onePage ? "Rough answers are fine. They tell us how much power you use, and when." : qp === 2 ? "Pick one. You can switch any time and the results follow." : qp === 3 ? "Rough answers are fine. They tell us how much power you use, and when." : "Tap all that apply. They change when, and how much, power you use."}</span>
              </div>
            </div>
            )}
            {onePage ? (
              qp === 2 && isBiz ? (
              // Dec 2026 (Phil): a small business, 20,000 kWh a year at 70% peak / 30% off-peak, or its own figures.
              <div className={uc.choose} role="radiogroup" aria-label="How to work out your business's usage">
                <button type="button" role="radio" aria-checked={bizPick === "average"} className={`${uc.row} ${bizPick === "average" ? uc.rowOn : ""}`} onClick={() => pickBiz("average")}>
                  <span className={uc.radio} aria-hidden="true" />
                  <span className={uc.rowText}>
                    <b>Average small business</b>
                    <small>{BUSINESS_AVG_KWH.toLocaleString("en-AU")} kWh a year: {Math.round(BUSINESS_PEAK_SHARE * 100)}% peak, {100 - Math.round(BUSINESS_PEAK_SHARE * 100)}% off-peak.</small>
                  </span>
                  <span className={uc.badge}>Quickest</span>
                </button>
                {bizPick === "average" && (
                  <div className={uc.body}>
                    <p className={uc.avgLine}>
                      We&apos;ll price every business plan for <b>{BUSINESS_AVG_KWH.toLocaleString("en-AU")} kWh a year</b>, {Math.round(BUSINESS_PEAK_SHARE * 100)}% of it in peak hours.{" "}
                      <InfoTip label="About the average small business">
                        A typical small shop, office or café, about {Math.round(BUSINESS_AVG_KWH / 365).toLocaleString("en-AU")} kWh a day, mostly during opening hours.
                        Your own costs could be quite different: your bill, or your own kWh, gives a sharper answer.
                      </InfoTip>
                    </p>
                  </div>
                )}

                <button type="button" role="radio" aria-checked={bizPick === "typed"} className={`${uc.row} ${bizPick === "typed" ? uc.rowOn : ""}`} onClick={() => pickBiz("typed")}>
                  <span className={uc.radio} aria-hidden="true" />
                  <span className={uc.rowText}>
                    <b>Enter my usage</b>
                    <small>Your kWh a year, from your bills or your best guess.</small>
                  </span>
                  <span className={uc.chev} aria-hidden="true">▾</span>
                </button>
                {bizPick === "typed" && (
                  <div className={uc.body}>
                    <div className={w.usageGrid}>
                      <label className={w.rate} htmlFor="bizKwh">
                        <span className={w.rateLabel}>Usage a year</span>
                        <span className={w.suffixWrap}>
                          <input id="bizKwh" type="number" inputMode="decimal" min={0} placeholder={BUSINESS_AVG_KWH.toLocaleString("en-AU").replace(/,/g, "")} value={bizKwhRaw} onChange={(e) => setBizKwhRaw(e.target.value)} />
                          <span className={w.suffix}>kWh</span>
                        </span>
                      </label>
                      <label className={w.rate} htmlFor="bizPeak">
                        <span className={w.rateLabel}>In peak hours</span>
                        <span className={w.suffixWrap}>
                          <input id="bizPeak" type="number" inputMode="numeric" min={0} max={100} value={bizPeakRaw} onChange={(e) => setBizPeakRaw(e.target.value)} />
                          <span className={w.suffix}>%</span>
                        </span>
                      </label>
                      <label className={w.rate} htmlFor="bizPaid">
                        <span className={w.rateLabel}>What you pay a year <span className={w.opt}>(optional)</span></span>
                        <span className={w.suffixWrap}>
                          <input id="bizPaid" type="number" inputMode="decimal" min={0} placeholder="e.g. 6200" value={bizPaidRaw} onChange={(e) => setBizPaidRaw(e.target.value)} />
                          <span className={w.suffix}>$</span>
                        </span>
                      </label>
                    </div>
                    <p className={w.qSub}>
                      A quarter&apos;s bill? Times it by 4. Peak is usually weekday business hours; not sure, leave {Math.round(BUSINESS_PEAK_SHARE * 100)}%.
                      {bizKwh > SMALL_BUSINESS_MAX_KWH ? ` Over ${SMALL_BUSINESS_MAX_KWH.toLocaleString("en-AU")} kWh a year is a large customer in Victoria: retailers usually quote you directly, so treat these prices as a guide.` : ""}
                    </p>
                  </div>
                )}

                <button type="button" aria-expanded={showUpload} className={`${uc.row} ${showUpload ? uc.rowOn : ""}`} onClick={() => setShowUpload((v) => !v)}>
                  <span className={uc.rowIcon} aria-hidden="true"><Icon name="camera" size={18} /></span>
                  <span className={uc.rowText}>
                    <b>Snap or upload my bill</b>
                    <small>Most accurate: your real usage and rates. About 30 seconds.</small>
                  </span>
                  <span className={uc.chev} aria-hidden="true">▾</span>
                </button>
                {showUpload && (
                  <div className={uc.uploadBody}>
                    <BillPhotoUpload variant="strip" onApply={handleBillExtracted} stripTitle="Your business bill, read for you" stripSub="Power bill, photo or PDF. We fill in everything." />
                  </div>
                )}
              </div>
              ) : qp === 2 ? (
              <div className={uc.choose} role="radiogroup" aria-label="How to work out your usage">
                <button type="button" role="radio" aria-checked={usagePick === "average"} className={`${uc.row} ${usagePick === "average" ? uc.rowOn : ""}`} onClick={() => pickUsage("average")}>
                  <span className={uc.radio} aria-hidden="true" />
                  <span className={uc.rowText}>
                    <b>Average home</b>
                    <small>{AVERAGE_ANNUAL_KWH.toLocaleString("en-AU")} kWh a year, a typical Victorian home.</small>
                  </span>
                  <span className={uc.badge}>Quickest</span>
                </button>
                {usagePick === "average" && (
                  <div className={uc.body}>
                    <p className={uc.avgLine}>
                      We&apos;ll price every plan for <b>{AVERAGE_ANNUAL_KWH.toLocaleString("en-AU")} kWh a year</b>.{" "}
                      <InfoTip label="About the average home">
                        The usage the Essential Services Commission uses for the default offer, about {(AVERAGE_ANNUAL_KWH / 365).toLocaleString("en-AU", { maximumFractionDigits: 1 })} kWh a day. 
                        It shows what each plan costs a typical Victorian home on your network. Your own costs could be quite different: a bill, or a few answers about your home, gives a sharper answer.
                      </InfoTip>
                    </p>
                  </div>
                )}

                <button type="button" role="radio" aria-checked={usagePick === "bill"} className={`${uc.row} ${usagePick === "bill" ? uc.rowOn : ""}`} onClick={() => pickUsage("bill")}>
                  <span className={uc.radio} aria-hidden="true" />
                  <span className={uc.rowText}>
                    <b>Enter my usage</b>
                    <small>The kWh from a bill, or your best guess.</small>
                  </span>
                  <span className={uc.chev} aria-hidden="true">▾</span>
                </button>
                {usagePick === "bill" && (
                  <div className={uc.body}>
              <BillKwhCard
                bill={{ kwhRaw: calKwhRaw, endMonth: calEndMonth, onKwh: setCalKwhRaw, onEndMonth: setCalEndMonth, forecast: billForecast }}
                days={days}
                onDays={setDays}
                profile={profile}
                figure={calFigure}
                onFigure={setCalFigure}
                dollarsRaw={currentBillRaw}
                onDollars={setCurrentBillRaw}
                kwhFromDollars={kwhFromDollars}
                compact
              />
                    <EstimateStrip profile={profile} forecast={billForecast} />
                  </div>
                )}

                {/* 14 Nov 2026 (Phil): the bill photo, as the third option. */}
                <button type="button" aria-expanded={showUpload} className={`${uc.row} ${showUpload ? uc.rowOn : ""}`} onClick={() => setShowUpload((v) => !v)}>
                  <span className={uc.rowIcon} aria-hidden="true"><Icon name="camera" size={18} /></span>
                  <span className={uc.rowText}>
                    <b>Snap or upload my bill</b>
                    <small>Most accurate: your real usage and rates. About 30 seconds.</small>
                  </span>
                  <span className={uc.chev} aria-hidden="true">▾</span>
                </button>
                {showUpload && (
                  <div className={uc.uploadBody}>
                    <BillPhotoUpload variant="strip" onApply={handleBillExtracted} stripTitle="Your bill, read for you" stripSub="Power bill, photo or PDF. We fill in everything and skip the questions." />
                  </div>
                )}
                {/* 14 Nov 2026: the home questions are still there, as a link. */}
                <button type="button" className={uc.homeLink} onClick={() => { pickUsage("home"); goQ(3, "fwd"); }}>
                  {usagePick === "home" ? "Estimating from your home: tap Next for the questions" : "Not sure? Answer a few quick questions about your home →"}
                </button>
                {usagePick !== "bill" && !showPay && !currentBillRaw && (
                  <button type="button" className={uc.homeLink} onClick={() => setShowPay(true)}>+ Add what you pay now (optional)</button>
                )}
                {usagePick !== "bill" && (showPay || !!currentBillRaw) && (
                  <div className={uc.payBox}>
                    <h3 className={w.qTitle}>Roughly what do you pay? <span className={w.opt}>(optional)</span></h3>
                    <p className={w.qSub}>For one bill. Leave it blank and we&apos;ll compare against the default offer, the government&apos;s reference price.</p>
                    <div className={w.money}>
                      <input type="number" inputMode="decimal" min={0} step={0.01} placeholder="e.g. 425" value={currentBillRaw} onChange={(e) => setCurrentBillRaw(e.target.value)} aria-label="What you pay per bill" />
                    </div>
                    {!showRates ? (
                      <button type="button" className={w.extraBtn} onClick={() => setShowRates(true)}>+ I know my rates (c/kWh)</button>
                    ) : (
                      <div style={{ marginTop: 14 }}>
                        <YourRates form={ratesForm} onChange={patchRates} split={false} showCl={false} showSolar={profile.hasSolar} cost={ratesCost} billTotal={typedBill !== null && !Number.isNaN(typedBill) ? typedBill : null} />
                      </div>
                    )}
                  </div>
                )}
              </div>
              ) : qp === 3 ? (
                <>
                  <EstimateStrip profile={profile} forecast={billForecast} />
                  {homeBasics}
                </>
              ) : (
                homeExtras
              )
            ) : (
              homeQuestions
            )}
          </div>
        )}

        {(onePage ? propertyType !== "embedded" && !nonVic && qp === 5 : inputStep === 3) && (
          <div className={styles.card}>
            <div className={styles.stepHead}>
              <div className={`${styles.stepIcon} ${styles.stepIconAmber}`}>
                <IconGauge />
              </div>
              <div className={styles.stepHeadText}>
                <div className={styles.stepLabel}>
                  <span className={styles.stepNum}>{onePage ? qIdx + 1 : 3}</span> {onePage ? "Your estimate" : "Your bill"}
                </div>
                <span className={styles.stepSub}>
                  {onePage
                    ? isBiz
                      ? bizPick === "typed" && bizKwh > 0 ? "Your business's usage, as you entered it. Go back a step to change it." : "The average small business. Go back a step to make it yours."
                      : usageSource === "average" ? "The average Victorian home. Go back a step to make it yours." : "Worked out from your answers. Go back to change them."
                    : "A few numbers from your bill make this exact. No bill? We'll estimate."}
                </span>
              </div>
            </div>

            {/* Q: bill or estimate */}
            {!onePage && <section className={w.q}>
              <div className={w.qHead}>
                <span className={w.qNum}>1</span>
                <div>
                  <h3 className={w.qTitle}>Do you have a recent electricity bill?</h3>
                  <p className={w.qSub}>Paper, PDF or the app all work. It only takes a couple of minutes.</p>
                </div>
              </div>
              <div className={w.big}>
                <button type="button" aria-pressed={usageSource === "bill"} className={usageSource === "bill" ? w.bigOn : w.bigBtn} onClick={() => setUsageSource("bill")}>
                  <span className={w.bigIcon} aria-hidden="true"><Icon name="file" size={22} /></span>
                  <span><b>Yes, I have a bill</b>Snap a photo or copy a few numbers. Most accurate.</span>
                  <span className={w.tick} aria-hidden="true">✓</span>
                </button>
                <button type="button" aria-pressed={useEst} className={useEst ? w.bigOn : w.bigBtn} onClick={() => setUsageSource("estimate")}>
                  <span className={w.bigIcon} aria-hidden="true"><Icon name="home" size={22} /></span>
                  <span><b>No, estimate it for me</b>We&apos;ll use your answers about your home.</span>
                  <span className={w.tick} aria-hidden="true">✓</span>
                </button>
                <button type="button" aria-pressed={usageSource === "average"} className={`${usageSource === "average" ? w.bigOn : w.bigBtn} ${w.bigWide}`} onClick={() => setUsageSource("average")}>
                  <span className={w.bigIcon} aria-hidden="true"><Icon name="chart" size={22} /></span>
                  <span><b>Not sure? Use the average home</b>{AVERAGE_ANNUAL_KWH.toLocaleString("en-AU")} kWh a year, the Victorian benchmark.</span>
                  <span className={w.tick} aria-hidden="true">✓</span>
                </button>
              </div>
            </section>}

            {/* Q: how long is the bill. On the one-page questions, the bill card
                above already asked (with its 1, 2 or 3 months): don't ask twice. */}
            {!(onePage && calKwh > 0) && !(isBiz && onePage) && <section className={w.q}>
              <div className={w.qHead}>
                {!onePage && <span className={w.qNum}>{qn(2)}</span>}
                <div>
                  <h3 className={w.qTitle}>{usageSource !== "bill" ? "How often do you get a bill?" : "How long does your bill cover?"}</h3>
                  {usageSource === "bill" && <p className={w.qSub}>Look for the billing period, e.g. “1 Jul to 30 Sep”.</p>}
                </div>
              </div>
              <div className={w.pills}>
                {([[30, "Monthly"], [61, "2 months"], [91, "Quarterly"]] as [number, string][]).map(([d, l]) => (
                  <button key={d} type="button" aria-pressed={days === d} className={days === d ? w.pillOn : w.pill} onClick={() => setDays(d)}>{l}</button>
                ))}
                <label className={w.inline} style={{ marginTop: 0 }}>
                  or
                  <input
                    className={w.daysInput}
                    type="number"
                    min={1}
                    max={366}
                    value={days}
                    onChange={(e) => setDays(Math.max(1, parseFloat(e.target.value) || 91))}
                    aria-label="Days in the bill"
                  />
                  days
                </label>
              </div>
            </section>}


            {useEst ? (
              <>
                <section className={w.q}>
                  <div className={w.qHead}>
                    {!onePage && <span className={w.qNum}>{qn(3)}</span>}
                    <div>
                      <h3 className={w.qTitle}>Here&apos;s what we think your home uses</h3>
                    </div>
                  </div>
                  <EstimatePanel
                    profile={profile}
                    billDays={days}
                    bill={{ kwhRaw: calKwhRaw, endMonth: calEndMonth, onKwh: setCalKwhRaw, onEndMonth: setCalEndMonth, forecast: billForecast }}
                    showInput={false}
                  />
                </section>

                {/* On the one-page questions, "what you pay" is asked on page 2 with the usage (1 Nov 2026). */}
                {!onePage && (
                <section className={w.q}>
                    <div className={w.qHead}>
                      {!onePage && <span className={w.qNum}>{qn(4)}</span>}
                      <div>
                        {onePage && typedBillOk ? (
                          <>
                            <h3 className={w.qTitle}>What you pay</h3>
                            <p className={w.qSub}>From your bill above. Change it here or there: it&apos;s the same number.</p>
                          </>
                        ) : (
                          <>
                            <h3 className={w.qTitle}>Roughly what do you pay? <span className={w.opt}>(optional)</span></h3>
                            <p className={w.qSub}>For one bill. Leave it blank and we&apos;ll compare against the default offer, the government&apos;s reference price.</p>
                          </>
                        )}
                      </div>
                    </div>
                    <div className={w.money}>
                      <input type="number" inputMode="decimal" min={0} step={0.01} placeholder="e.g. 425" value={currentBillRaw} onChange={(e) => setCurrentBillRaw(e.target.value)} aria-label="What you pay per bill" />
                    </div>
                    {!showRates ? (
                      <button type="button" className={w.extraBtn} onClick={() => setShowRates(true)}>+ I know my rates (c/kWh)</button>
                    ) : (
                      <div style={{ marginTop: 14 }}>
                        <YourRates form={ratesForm} onChange={patchRates} split={false} showCl={false} showSolar={profile.hasSolar} cost={ratesCost} billTotal={typedBill !== null && !Number.isNaN(typedBill) ? typedBill : null} />
                      </div>
                    )}
                  </section>
                )}
              </>
            ) : isBiz && usageSource !== "bill" ? (
              // Dec 2026: a business without a bill: the average small business, or its own yearly kWh.
              <section className={w.q}>
                <div className={w.estimate}>
                  <div className={w.estBig}>
                    <b>{Math.round(bizYearKwh).toLocaleString("en-AU")} kWh a year</b>, about {Math.round(bizYearKwh / 365).toLocaleString("en-AU")} kWh a day:{" "}
                    {Math.round(bizYearKwh * (bizPick === "typed" ? bizShare : BUSINESS_PEAK_SHARE)).toLocaleString("en-AU")} in peak hours and{" "}
                    {Math.round(bizYearKwh * (1 - (bizPick === "typed" ? bizShare : BUSINESS_PEAK_SHARE))).toLocaleString("en-AU")} off-peak.
                  </div>
                  <span className={w.rateHint}>
                    Single-rate plans are priced on the total; time-of-use plans on the peak and off-peak split. Prices include GST
                    (registered for GST? you claim it back).
                  </span>
                </div>
              </section>
            ) : usageSource === "average" ? (
              <section className={w.q}>
                {!onePage && (
                  <div className={w.qHead}>
                    <span className={w.qNum}>3</span>
                    <div>
                      <h3 className={w.qTitle}>We&apos;ll use the average Victorian home</h3>
                      <p className={w.qSub}>For when you don&apos;t have a bill or don&apos;t know your usage.</p>
                    </div>
                  </div>
                )}
                <div className={w.estimate}>
                  <div className={w.estBig}>
                    <b>{AVERAGE_ANNUAL_KWH.toLocaleString("en-AU")} kWh a year</b>, about {(AVERAGE_ANNUAL_KWH / 365).toLocaleString("en-AU", { maximumFractionDigits: 1 })} kWh a day, or ~
                    {Math.round(avg.peak + avg.shoulder + avg.offpeak + avg.anytime).toLocaleString("en-AU")} kWh a bill.
                  </div>
                  {!onePage && (
                    <span className={w.rateHint}>
                      It&apos;s the figure the Essential Services Commission uses for the Victorian Default Offer, so you&apos;ll see what each plan costs a
                      typical home. Your own costs could be quite different: add a bill or answer the questions about your home for a sharper answer.
                    </span>
                  )}
                </div>
              </section>
            ) : (
              <>
                <section className={w.q}>
                  <div className={w.qHead}>
                    <span className={w.qNum}>3</span>
                    <div>
                      <h3 className={w.qTitle}>What was the total? <span className={w.opt}>(optional)</span></h3>
                      <p className={w.qSub}>&ldquo;Total amount due&rdquo; or &ldquo;New charges&rdquo;, including GST. Skip it if you enter your rates below.</p>
                    </div>
                  </div>
                  <div className={w.money}>
                    <input type="number" inputMode="decimal" min={0} step={0.01} placeholder="e.g. 425.31" value={currentBillRaw} onChange={(e) => setCurrentBillRaw(e.target.value)} aria-label="Bill total" />
                  </div>
                </section>

                <section className={w.q}>
                  <div className={w.qHead}>
                    <span className={w.qNum}>4</span>
                    <div>
                      <h3 className={w.qTitle}>How much electricity did you use?</h3>
                      <p className={w.qSub}>Shown in kWh in the usage or charges section. If your bill splits it by time of day, pick &ldquo;Split by time&rdquo;.</p>
                    </div>
                  </div>
                  <div className={w.pills}>
                    <button type="button" aria-pressed={mode === "simple"} className={mode === "simple" ? w.pillOn : w.pill} onClick={() => setMode("simple")}>One total</button>
                    <button type="button" aria-pressed={mode === "detailed"} className={mode === "detailed" ? w.pillOn : w.pill} onClick={() => setMode("detailed")}>Split by time (peak / off-peak)</button>
                  </div>
                  {mode === "simple" ? (
                    <div className={w.usageGrid}>
                      <label className={w.rate} htmlFor="anytime">
                        <span className={w.rateLabel}>Total usage</span>
                        <span className={w.suffixWrap}>
                          <input id="anytime" type="number" inputMode="decimal" min={0} value={anytime || ""} placeholder="e.g. 1150" onChange={(e) => setAnytime(parseFloat(e.target.value) || 0)} />
                          <span className={w.suffix}>kWh</span>
                        </span>
                      </label>
                    </div>
                  ) : (
                    <div className={w.usageGrid}>
                      {([["peak", "Peak", peak, setPeak], ["shoulder", "Shoulder (if listed)", shoulder, setShoulder], ["offpeak", "Off-peak", offpeak, setOffpeak]] as [string, string, number, (n: number) => void][]).map(([id, label, val, set]) => (
                        <label className={w.rate} htmlFor={id} key={id}>
                          <span className={w.rateLabel}>{label}</span>
                          <span className={w.suffixWrap}>
                            <input id={id} type="number" inputMode="decimal" min={0} value={val} onChange={(e) => set(parseFloat(e.target.value) || 0)} />
                            <span className={w.suffix}>kWh</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                  <button type="button" className={w.extraBtn} onClick={() => setShowCl((v) => !v)}>
                    {showCl ? "− No separate hot-water meter" : "+ I have a separate off-peak hot-water meter (controlled load)"}
                  </button>
                  {showCl && (
                    <div className={w.usageGrid}>
                      <label className={w.rate} htmlFor="cl">
                        <span className={w.rateLabel}>Controlled load</span>
                        <span className={w.suffixWrap}>
                          <input id="cl" type="number" inputMode="decimal" min={0} value={cl || ""} onChange={(e) => setCl(parseFloat(e.target.value) || 0)} />
                          <span className={w.suffix}>kWh</span>
                        </span>
                      </label>
                    </div>
                  )}
                  {hasSolarEff && (
                    <div className={w.usageGrid}>
                      <label className={w.rate} htmlFor="solarExport">
                        <span className={w.rateLabel}>Solar sent to the grid</span>
                        <span className={w.suffixWrap}>
                          <input id="solarExport" type="number" inputMode="decimal" min={0} placeholder="e.g. 450" value={solarExportRaw} onChange={(e) => setSolarExportRaw(e.target.value)} />
                          <span className={w.suffix}>kWh</span>
                        </span>
                        <span className={w.rateHint}>Usually labelled &ldquo;exported&rdquo; or &ldquo;feed-in&rdquo;.</span>
                      </label>
                    </div>
                  )}
                  {showUnlock && (
                    <p className={w.skip}>Tip: a peak / off-peak split lets us price up to {matches.length + potentialWithTou} plans instead of {matches.length}.</p>
                  )}
                </section>

                <section className={w.q}>
                  <div className={w.qHead}>
                    <span className={w.qNum}>5</span>
                    <div>
                      <h3 className={w.qTitle}>Your rates <span className={w.opt}>(recommended)</span></h3>
                      <p className={w.qSub}>The prices on your current plan. They let us price your plan exactly and show it next to the cheapest on your dashboard.</p>
                    </div>
                  </div>
                  <YourRates
                    form={ratesForm}
                    onChange={patchRates}
                    split={mode === "detailed"}
                    showCl={showCl}
                    showSolar={hasSolarEff}
                    cost={ratesCost}
                    billTotal={typedBill !== null && !Number.isNaN(typedBill) ? typedBill : null}
                  />
                </section>
              </>
            )}

            {/* 14 Nov 2026 (Phil): one sentence, the numbers in bold; the bill line moved down here. */}
            {bizLoading ? (
              <p className={styles.counterLine}>Loading business plans…</p>
            ) : isBiz && totalInDist === 0 ? (
              <p className={styles.counterLine}>Business plans for your network are on their way: they&apos;re added with our next morning price check.</p>
            ) : (
              <p className={styles.counterLine}><b>{matches.length} of {totalInDist} {isBiz ? "business plans" : "plans"}</b> on your network will be priced for you.</p>
            )}
            {onePage && (
              <p className={w.switchLine}>
                Got the whole bill?{" "}
                <button type="button" onClick={() => { setUsageSource("bill"); setInputStep(3); }}>Type in all its numbers</button>{" "}
                or <button type="button" onClick={() => goQ(qPages[0], "back")}>snap or upload it</button> for exact figures and your real rates.
              </p>
            )}
          </div>
        )}

        </div>

        {blockReason && !quietBlock && !(onStep1 && propertyType === "embedded") && (!onePage || qp === 1 || qp === 5) && (
          <p className={styles.blockNote} role="status">
            {blockReason}
            {inputStep === 3 && usageSource === "bill" && !billFlag && (
              <>
                {" "}
                <button type="button" className={styles.blockAction} onClick={() => setUsageSource("average")}>
                  Use the average home ({AVERAGE_ANNUAL_KWH.toLocaleString("en-AU")} kWh a year)
                </button>
              </>
            )}
          </p>
        )}
        {onePage ? (
        <div className={styles.wizardNav}>
          {qIdx > 0 ? (
            <button type="button" className={styles.wizardBackBtn} onClick={qBack}>← Back</button>
          ) : (
            <span />
          )}
          <span className={uc.navRight}>
            {usagePick === "bill" && (qp === 3 || qp === 4) && (
              <button type="button" className={uc.skip} onClick={() => goQ(postcode.length < 4 || !networkKnown ? 1 : 5, "fwd")}>Skip: use my bill&apos;s kWh</button>
            )}
            {qp !== 5 ? (
              <button type="button" className={styles.heroCta} disabled={qp === 1 && !!blockReason} onClick={qNext}>Next →</button>
            ) : (
              <button type="button" className={styles.heroCta} disabled={!!blockReason} onClick={() => { setStage("results"); scrollToTop(); }}>See my cheapest options →</button>
            )}
          </span>
        </div>
        ) : (
        <div className={styles.wizardNav}>
          {inputStep > 1 && !onePage ? (
            <button
              type="button"
              className={styles.wizardBackBtn}
              onClick={() => {
                setInputStep((s) => prevInputStep(s));
                scrollToTop();
              }}
            >
              ← Back
            </button>
          ) : (
            <span />
          )}
          {inputStep < 3 && !onePage ? (
            <button
              type="button"
              className={styles.heroCta}
              disabled={!!blockReason}
              onClick={() => {
                setInputStep((s) => nextInputStep(s));
                scrollToTop();
              }}
            >
              Next →
            </button>
          ) : (
            <button
              type="button"
              className={styles.heroCta}
              disabled={!!blockReason}
              onClick={() => {
                setStage("results");
                scrollToTop();
              }}
            >
              See my cheapest options →
            </button>
          )}
        </div>
        )}
        {/* 4 Nov 2026: the promise sits where they've just given their details. */}
        {(onePage ? qp === 5 : inputStep >= 3) && <div className={styles.promiseRow}><NoCalls center /></div>}
        <div className={styles.stickyBar}>
          {/* A greyed button says nothing on its own: show what's missing right above it. */}
          {blockReason && !quietBlock && (!onePage || qp === 1 || qp === 5) && <p className={styles.stickyReason} role="status">{blockReason}</p>}
          {onePage ? (
            qp !== 5 ? (
              <span className={uc.stickyRow}>
                {qIdx > 0 && <button type="button" className={uc.stickyBack} onClick={qBack} aria-label="Back">←</button>}
                <button type="button" className={styles.stickyBtn} disabled={qp === 1 && !!blockReason} onClick={qNext}>
                  Next · step {qIdx + 1} of {qPages.length} →
                </button>
              </span>
            ) : (
              <span className={uc.stickyRow}>
                <button type="button" className={uc.stickyBack} onClick={qBack} aria-label="Back">←</button>
                <button type="button" className={styles.stickyBtn} disabled={!!blockReason} onClick={() => { setStage("results"); scrollToTop(); }}>See my savings →</button>
              </span>
            )
          ) : inputStep < 3 && !onePage ? (
            <button type="button" className={styles.stickyBtn} disabled={!!blockReason} onClick={() => { setInputStep((s) => nextInputStep(s)); scrollToTop(); }}>
              Next · step {inputStep} of 3 →
            </button>
          ) : (
            <button type="button" className={styles.stickyBtn} disabled={!!blockReason} onClick={() => { setStage("results"); scrollToTop(); }}>
              See my savings →
            </button>
          )}
        </div>
          </>
        )}
          </>
        )}

        {stage === "results" && (
          <>
        <section className={styles.resultsTopBar}>
          <button
            type="button"
            className={styles.backLink}
            onClick={() => {
              setStage("input");
              scrollToTop();
            }}
          >
            ← Edit my details
          </button>
          {matches.length > 0 && (
            <span className={styles.resultsSub}>
              {matches.length} plans · {retailersHere} retailers{" "}
              <InfoTip label="Which plans">The plans we track from retailers with plans for you on {distributor}: not every plan in the market.</InfoTip>
              {" "}· {distributor} · {days} days ·{" "}
              <span className={PRICES_STALE ? styles.freshStale : styles.fresh} title={PRICES_STALE ? "These prices may be out of date" : "Retailers' published prices"}>
                prices {fmtUpdated()}{PRICES_STALE ? " (may be out of date)" : ""}
              </span>
            </span>
          )}
        </section>
          {matches.length > 0 && <RepeatNudge />}
          {usageSource === "bill" && scanBanner && !useEst && !useAvg && (
            <div className={styles.readStrip}>
              <span className={styles.readStripTick} aria-hidden="true">✓</span>
              <span className={styles.readStripText}>
                <b>Read from your bill</b>
                <span>
                  {scanBanner.retailer ? `${scanBanner.retailer} · ` : ""}{distributor} · {days} days · {Math.round(usageAnytime + usagePeak + usageShoulder + usageOffpeak + clKwh).toLocaleString("en-AU")} kWh
                  {typedBill !== null && !Number.isNaN(typedBill) ? ` · ${fmtCurrency(typedBill)}` : ""}
                </span>
                {lastBill?.usageEstimated && <span className={styles.readStripNote}>Your retailer estimated this read, so the next bill may correct the usage. The ranking holds; the dollars can move a little.</span>}
              </span>
              {dualGas && <Link href="/gas" className={styles.readStripEdit}>Gas result →</Link>}
              <button type="button" className={styles.readStripEdit} onClick={() => { setStage("input"); setEntry("read"); scrollToTop(); }}>Check</button>
            </div>
          )}
          {top && (
            <SaveCheck
              variant="top"
              billingDays={days}
              referenceTotal={bench}
              bestTotal={top.total}
              bestRetailer={top.plan[0]}
              bestPlanName={top.plan[2]}
              source={haveBill ? "bill" : "manual"}
              profile={subscribeProfile}
            />
          )}

          {!top ? (
            <div className={styles.emptyState}>
              {bizLoading
                ? "Loading business plans…"
                : isBiz && totalInDist === 0
                  ? "Business plans for your network are added with our next morning price check. Check back tomorrow, or leave your email and we'll send your result."
                  : "No comparable plans yet — go back and enter your usage (or switch to detailed peak/off-peak entry) to see ranked results."}
            </div>
          ) : (
            <>
              {/* 14 Nov 2026 (Phil): the plain "Average Victorian home" line moved into the result's heading; only the bill warning stays here. */}
              {useAvg && billUsageThin && usageSource === "bill" && (
                <div className={styles.avgNote} role="status">
                  <Icon name="chart" size={18} />
                  <div>
                    {billUsageThin && usageSource === "bill" ? (
                      <>
                        <b>Your bill doesn&apos;t show enough usage to compare on</b>
                        <p>
                          {Math.round((mode === "detailed" ? peak + shoulder + offpeak : anytime) + cl).toLocaleString("en-AU")} kWh over {days} days looks
                          incomplete (a new account, a short or estimated read, or an empty {isBiz ? "site" : "house"}?). So these figures use the average {isBiz ? "small business" : "Victorian home"}:{" "}
                          {(isBiz ? BUSINESS_AVG_KWH : AVERAGE_ANNUAL_KWH).toLocaleString("en-AU")} kWh a year.{" "}
                          <button type="button" className={styles.blockAction} onClick={() => setKeepUsageFor(usageSig)}>Use my bill&apos;s usage anyway</button>
                        </p>
                      </>
                    ) : (
                      <p className={styles.avgOneLine}>
                        <b>Average Victorian home</b> · {AVERAGE_ANNUAL_KWH.toLocaleString("en-AU")} kWh a year.{" "}
                        <InfoTip label="About the average home">The Essential Services Commission&apos;s benchmark, used for the default offer. Your own costs could be quite different: a bill gives your real numbers.</InfoTip>
                      </p>
                    )}
                  </div>
                </div>
              )}
              {billMismatch && (
                <div className={styles.mismatchNote} role="alert">
                  <Icon name="alert" size={18} />
                  <div>
                    <b>Your bill total and your usage don&apos;t match</b>
                    <p>
                      {fmtCurrency(billMismatch.billTotal)} for {billMismatch.days} days
                      {billMismatch.impliedKwh !== null ? <> is about <b className={styles.inlineB}>{billMismatch.impliedKwh.toLocaleString("en-AU")} kWh</b>{billMismatch.basis === "rates" ? " at your rates" : " at typical prices"}</> : <> doesn&apos;t even cover the supply charge</>}
                      , but we&apos;re comparing on {Math.round(billMismatch.usageKwh).toLocaleString("en-AU")} kWh
                      {billMismatch.basis === "rates" ? <> (your rates make that {fmtCurrency(billMismatch.usageCost)})</> : <> (about {fmtCurrency(billMismatch.usageCost)} on the default offer)</>}.{" "}
                      {billMismatch.basis === "rates"
                        ? "So the comparison prices your plan's rates on the same usage as every other plan, not the bill total."
                        : "So until they match, we compare against the default offer, not the bill total."}
                    </p>
                    <p className={styles.mismatchActions}>
                      {billMismatch.impliedKwh !== null && (
                        <button type="button" className={styles.blockAction} onClick={() => applyBillKwh(billMismatch.impliedKwh as number)}>
                          Use {billMismatch.impliedKwh.toLocaleString("en-AU")} kWh, from my bill
                        </button>
                      )}
                      <button type="button" className={styles.blockAction} onClick={() => { setStage("input"); setInputStep(3); scrollToTop(); }}>
                        Check my usage and bill total
                      </button>
                    </p>
                  </div>
                </div>
              )}
              {dollarsOnly && !useAvg && (
                <p className={styles.movedNote}>
                  We used your {fmtCurrency(typedBill as number)} bill to work out roughly how much power you use (about {Math.round(calKwh).toLocaleString("en-AU")} kWh),
                  at the default offer&apos;s prices. Without your own rates we can&apos;t tell what you pay per kWh, so these savings are against the default offer,
                  not your plan.{" "}
                  <button type="button" className={styles.blockAction} onClick={() => { setStage("input"); setShowRates(true); scrollToTop(); }}>Add your rates from the bill</button>
                </p>
              )}
              {billMoved && !billMismatch && (
                <p className={styles.movedNote}>
                  Your {fmtCurrency(billMoved.from)} bill was for about {Math.round(billMoved.kwh).toLocaleString("en-AU")} kWh. Plans are priced on a typical {days} days across the
                  year ({Math.round(usageKwh).toLocaleString("en-AU")} kWh), so we&apos;ve put your bill on the same usage at its own price per kWh: {fmtCurrency(billMoved.to)}.
                </p>
              )}
              {/* 14 Nov 2026 (Phil): the "Get your exact answer" photo card removed from the result; "Edit my details" goes back to it. */}
              {/* 14 Nov 2026 (Phil): the daily check sits above the result, short. */}
              {/* 20 Dec 2026: the offer names the saving just found and the price in one line, for homes and
                  businesses. The guarantee line shows once lib/guarantee.ts is switched on. */}
              {worthSwitching && free && !gated && (
                <div className={`${ph.card} ${ph.above}`}>
                  <b className={ph.title}><Icon name="refresh" size={18} /> We check this every day, automatically, for you.</b>
                  <span className={ph.sub}>
                    {haveBill
                      ? <>{isBiz ? "Your business is" : "You're"} paying about <b>${Math.round(yearlySave).toLocaleString("en-AU")} a year</b> too much today.</>
                      : <>There&apos;s up to <b>${Math.round(yearlySave).toLocaleString("en-AU")} a year</b> to save today.</>}{" "}
                    {isBiz
                      ? <>{haveBill ? "Keep it from happening again with" : "We'll keep watching it for you with"} {BUSINESS_PLUS_NAME}: <b>{BUSINESS_YEAR_LINE}</b>.</>
                      : <>{haveBill ? "Keep it from happening again for" : "We'll keep watching it for you for"} <b>{HOME_YEAR_LINE}</b>.</>}
                  </span>
                  {GUARANTEE_LIVE && <span className={ph.promise}><Icon name="check" size={15} /> {GUARANTEE_LINE}</span>}
                  <button type="button" className={ph.btn} onClick={joinScroll}>Keep this checked every day →</button>
                </div>
              )}
              {worthSwitching && (
                <div className={r.hero}>
                  <span className={r.kicker}>{isBiz && useAvg ? (bizPick === "typed" && bizKwh > 0 && usageSource !== "bill" ? `Your business · ${Math.round(bizYearKwh).toLocaleString("en-AU")} kWh a year` : `Average small business · ${BUSINESS_AVG_KWH.toLocaleString("en-AU")} kWh a year`) : useAvg ? `Average Victorian home · ${AVERAGE_ANNUAL_KWH.toLocaleString("en-AU")} kWh a year` : useEst ? (billForecast ? (calFigure === "kwh" && typedCalKwh > 0 ? "Forecast from your bill's kWh" : "Forecast from your bill's total") : "Estimated from your answers") : haveBill ? (reconciled.basis === "rates" ? "Based on your rates" : "Based on your bill") : "Based on your usage"}</span>
                  {/* 14 Nov 2026 (Phil): the cheapest retailer first, with its logo and the saving in a box; then your offer vs theirs. */}
                  {(() => {
                    const named = !locked && !gated;
                    const same = haveBill && sameRetailer(currentRetailer, top.plan[0]);
                    const saveYear = Math.round(perYear(bench - top.total));
                    return (
                      <>
                        <div className={hp.pick}>
                          <div className={hp.who}>
                            <span className={hp.logo} aria-hidden="true">{named ? <RetailerLogo name={top.plan[0]} size={44} square /> : <Icon name="lock" size={20} />}</span>
                            <span className={hp.whoText}>
                              <small>{same ? "Cheapest: your own retailer" : "Cheapest retailer"}</small>
                              <b>{named ? top.plan[0] : "Unlock to see"}</b>
                            </span>
                          </div>
                          <div className={hp.save}>
                            Save{haveBill ? " " : " up to "}
                            <b><CountUp value={saveYear} format={(n) => `$${Math.round(n).toLocaleString("en-AU")}`} /></b> a year
                          </div>
                        </div>
                        <dl className={hp.rows}>
                          <div><dt>{haveBill ? `${youName} now` : "Your offer"}</dt><dd><CountUp value={bench * k} format={fmtCurrency} /> <span>{perLabel}</span></dd></div>
                          <div><dt>With {named ? top.plan[0] : "the cheapest plan"}</dt><dd><CountUp value={top.total * k} format={fmtCurrency} /> <span>{perLabel}</span></dd></div>
                        </dl>
                      </>
                    );
                  })()}
                  <p className={r.heroNote}>
                    Cheapest of {matches.length} plans from {retailersHere} retailers{RETAILER_COUNT >= BROAD_COVERAGE ? "" : ", not every retailer in Victoria"}.
                  </p>
                  {/* Same retailer, different plan (2 Nov 2026): folded away, open on tap. */}
                  {!locked && !gated && haveBill && sameRetailer(currentRetailer, top.plan[0]) && (
                    <details className={r.sameFold}>
                      <summary>No need to change retailer <span>how</span></summary>
                      <p>
                        {currentPlanSame(top)
                          ? <>{top.plan[0]} sells &ldquo;{tidyPlanName(top.plan)}&rdquo; to new customers for less than your bill. Ask them to move you onto today&apos;s rates: same company, same account.</>
                          : <>Just ask {top.plan[0]} to move you to &ldquo;{tidyPlanName(top.plan)}&rdquo;: same company, same account.</>}
                      </p>
                    </details>
                  )}
                  {gated ? (
                    <EmailGate dark email={email} setEmail={setEmail} wantsAlerts={wantsAlerts} setWantsAlerts={setWantsAlerts} onSubmit={handleLeadSubmit} status={leadStatus}
                      title={`Unlock the plan that saves you $${Math.round(perYear(bench - top.total)).toLocaleString("en-AU")} a year`}
                      sub={`Free. See the retailer, the plan and all ${matches.length} plans, and get a copy by email.`} />
                  ) : locked ? (
                    <button type="button" className={r.heroBtn} onClick={joinScroll}>
                      <Icon name="lock" size={16} /> See which retailer →
                    </button>
                  ) : free ? (
                    // 7 Nov 2026 (Phil): on the free result the hero sells the daily check, not the plan.
                    // The plan is a scroll away in the list; Plus is what we want them to do next.
                    // 14 Nov 2026 (Phil): the daily-check card now sits above the result; here just the link to the plan.
                    <div className={r.heroPlus}>
                      <a href="#top-plan" className={r.heroLink} onClick={(e) => { e.preventDefault(); openTopRow(); }}>or see the {top.plan[0]} plan ↓</a>
                    </div>
                  ) : (
                    // Members: straight to the top row of the list, opened, with the rates, conditions and the retailer's link.
                    <a href="#top-plan" className={r.heroBtn} onClick={(e) => { e.preventDefault(); openTopRow(); }}>
                      See the {top.plan[0]} plan ↓
                    </a>
                  )}
                  <span className={r.fine}>
                    <InfoTip tone="dark" text="How we worked this out" label="How we worked this out">
                      {period === "bill" ? <>Priced for your {days}-day bill, the same period as the bill itself. Quarterly and yearly figures are scaled from it.</> : <>Shown {perLabel}, scaled from your {days}-day {haveBill ? "bill" : "period"}.</>} Includes each plan&apos;s discounts, assuming you pay on time; leaves out
                      sign-up credits, fees and concessions. Confirm with the retailer. {PRICE_CHANGE_CLAUSE}
                    </InfoTip>
                  </span>
                </div>
              )}
              {/* 7 Nov 2026: a blurred taste of the dashboard on free results. */}
              {free && top && !gated && !isBiz && (
                <>
                  <LockedPreviews network={distributor} monthNow={(bench / days) * 30.4} monthBest={(top.total / days) * 30.4} haveBill={haveBill} retailer={currentRetailer ?? null} onUnlock={joinScroll} />
                </>
              )}
              {locked && !gated && worthSwitching && !atPricing && (
                <div className={styles.stickyBar}>
                  <button type="button" className={styles.stickyBtn} onClick={joinScroll}>
                    <Icon name="lock" size={15} /> See the cheapest plan · save ${Math.round(periodBreakdown(bench - top.total, days).annual).toLocaleString("en-AU")}/yr →
                  </button>
                </div>
              )}
              {/* No floating "Switch with…" bar (1 Nov 2026): it sent people off to the retailer
                  before they had read the result. The way to switch is on the best-plan card. */}
              {haveBill && !worthSwitching && (
                <div className={`${styles.resultHero} ${styles.resultHeroGood}`}>
                  <span className={styles.resultHeroKicker}>Based on your bill</span>
                  <div className={styles.resultHeroLabel}>Good news</div>
                  <div className={styles.resultHeroNum}>You&apos;re on a good deal</div>
                  <div className={r.compare}>
                    <div className={r.tile}>
                      <span className={r.tileLabel}>{youName} now</span>
                      <b>{fmtCurrency(bench * k)}</b>
                      <small>{perLabel}{haveBill && k !== 1 ? ` · your ${days}-day bill was ${fmtCurrency(bench)}` : ""}</small>
                    </div>
                    <div className={r.tile}>
                      <span className={r.tileLabel}>Cheapest we found</span>
                      <b>{fmtCurrency(top.total * k)}</b>
                      <small>{perLabel}</small>
                    </div>
                  </div>
                  <div className={styles.resultHeroSub}>
                    Nothing we found beats what you pay now by enough to bother. Plus members get an email when a plan would save them enough to be worth switching.
                  </div>
                </div>
              )}
              {gated && !worthSwitching && (
                <EmailGate email={email} setEmail={setEmail} wantsAlerts={wantsAlerts} setWantsAlerts={setWantsAlerts} onSubmit={handleLeadSubmit} status={leadStatus}
                  title={`Unlock all ${matches.length} plans, ranked for your ${isBiz ? "business" : "home"}`} sub="Free. See every retailer and plan, and get a copy by email." />
              )}
              {!gated && (<>
              <section className={styles.planListTop} aria-label="Plans compared" id="plans-compared" style={{ scrollMarginTop: 90 }}>
                    <div className={r.listHead}>
                      <div className={r.listTitleRow}>
                        <b>{allPlans ? "All plans, cheapest first" : "Cheapest plan from each retailer"}</b>
                        {!free && <div className={r.periodSeg} role="tablist" aria-label="Show prices per">
                          {periodOptions.map((pp) => (
                            <button key={pp} type="button" role="tab" aria-selected={period === pp} className={period === pp ? r.periodSegOn : undefined} onClick={() => setPeriod(pp)}>
                              {pp === "bill" ? `Your bill · ${days} days` : pp === "month" ? "Monthly" : pp === "quarter" ? "Quarterly" : "Yearly"}
                            </button>
                          ))}
                        </div>}
                      </div>
                      <div className={r.listTools}>
                        {/* 14 Nov 2026 (Phil): the free check shows market offers, one per retailer: no view toggle or offer-type filter. */}
                        {!free && <PlanViewToggle all={allPlans} onChange={(v) => { setAllPlans(v); setRowCount(6); }} retailers={perRetailer.length} plans={filteredMatches.length} />}
                        <div className={r.filters} role="group" aria-label="Filter plans">
                          {!free && <label className={r.filter}>
                            <span className={r.srOnly}>Offer type</span>
                            <select value={offerFilter} onChange={(e) => setOfferFilter(e.target.value as typeof offerFilter)}>
                              <option value="all">All offers</option>
                              <option value="MARKET">Market offers</option>
                              <option value="STANDING">Standing offers</option>
                            </select>
                          </label>}
                          <label className={r.filter}>
                            <span className={r.srOnly}>Tariff</span>
                            <select value={tariffFilter} onChange={(e) => setTariffFilter(e.target.value as typeof tariffFilter)}>
                              <option value="all">Any tariff</option>
                              <option value="single">Single rate</option>
                              <option value="tou">Time of use</option>
                            </select>
                          </label>
                        </div>
                      </div>
                      {member === true && !FREE_SHOWS_NAMES && <span className={r.memberView}><Icon name="check" size={13} /> Member view: you see every plan by name. Free checks see the 2 cheapest locked.</span>}
                      <span className={r.legendLine}>
                        {free ? <>Market offers, yearly, discounts included.</> : <>Prices {perLabel}, discounts included. Green = your saving.</>}
                        <InfoTip label="What the labels mean">
                          The green figure is what you&apos;d save against {haveBill ? "your bill" : "the default offer"}. Use the filters to show <b>market offers</b> (a retailer&apos;s own deal) or <b>standing offers</b> (the regulated default price, usually dearer), and single-rate or time-of-use plans. Prices assume you pay on time. Green ✓ labels are in the price; blue ones (credits, other conditions) aren&apos;t; amber ! ones are limits or fees to know about.
                        </InfoTip>
                      </span>
                    </div>

                    {listed.length > 0 && (
                    <div className={`${r.youLine} ${haveBill ? r.youLineBill : ""}`}>
                      <button type="button" className={r.youJump} onClick={jumpToBill} disabled={!billShown} aria-controls="your-bill-mark">
                        <span className={r.youPin}><Icon name="receipt" size={14} /> {haveBill ? youName : "Default offer"}</span>
                        <b className={r.youAmt}>{fmtCurrency(bench * k)} <small>{perLabel}</small></b>
                        {/* Every listed plan as a tick, cheapest first; the pin is where the bill falls. */}
                        <span className={r.youTrack} aria-hidden="true">
                          {listed.slice(0, 48).map((m, i) => (
                            <i key={i} className={m.total < bench - 0.005 ? r.youTickGood : r.youTick} />
                          ))}
                          <em className={r.youTrackPin} style={{ left: `${(Math.min(beatBill, Math.min(listed.length, 48)) / Math.max(1, Math.min(listed.length, 48))) * 100}%` }} />
                        </span>
                        <span className={r.youCount}>
                        {listed.length === 0 || beatBill === 0
                          ? <>Nothing here beats {haveBill ? "your bill" : "the default offer"}</>
                          : beatBill === listed.length
                            ? <><b>All {listed.length} {allPlans ? "plans" : "retailers"}</b> are cheaper than {haveBill ? "your bill" : "the default offer"}</>
                            : <><b>{beatBill} {allPlans ? (beatBill === 1 ? "plan" : "plans") : beatBill === 1 ? "retailer" : "retailers"}</b> {beatBill === 1 ? "is" : "are"} cheaper than {haveBill ? "your bill" : "the default offer"}</>}
                        </span>
                        {billShown && <span className={r.youGo}><span className={r.youRank}>#{beatBill + 1}</span> See where it sits <span className={r.youArrow} aria-hidden="true">↓</span></span>}
                      </button>
                      <InfoTip label="About your bill">
                        {useAvg ? "The average Victorian home" : useEst ? (billForecast ? (calFigure === "kwh" && typedCalKwh > 0 ? "Forecast from your bill's kWh" : "Forecast from your bill's total") : "Estimated from your answers") : haveBill ? "From your bill" : "For your usage"}: about{" "}
                        <b>{Math.round(kwhInPeriod * k).toLocaleString("en-AU")} kWh {perLabel}</b> ({days > 0 ? (kwhInPeriod / days).toFixed(1) : "0"} kWh a day)
                        {/* Only say how they're charged when it came from their bill: an estimate doesn't know. */}
                        {useEst || useAvg ? null : <>, charged {usagePeak + usageShoulder + usageOffpeak > 0 ? "by time of day" : "at one price all day"}{clKwh > 0 ? ", plus a separate hot-water meter" : ""}</>}
                        {haveBill && currentRetailer ? <> with {currentRetailer}</> : null}.
                        {haveBill && top && (
                          Math.abs(vsVdo(bench)) < 0.02 ? (
                            <>
                              {" "}That&apos;s about the same as the default offer ({fmtCurrency(vdoForUsage * k)} {perLabel}), the government&apos;s reference price.
                              {bench - top.total > 0.005 ? <> {locked ? "The cheapest plan" : top.plan[0]} would cost <b className={r.good}>{fmtCurrency((bench - top.total) * k)} {perLabel} less</b>.</> : null}
                            </>
                          ) : vsVdo(bench) > 0 ? (
                            <>
                              {" "}That&apos;s <b className={r.bad}>{pctVdo(vsVdo(bench)).replace(/^\+/, "")} more</b> than the default offer ({fmtCurrency(vdoForUsage * k)} {perLabel}), the government&apos;s reference price.
                            </>
                          ) : bench - top.total > 0.005 ? (
                            <>
                              {" "}You&apos;re under the default offer, but {locked ? "the cheapest plan" : top.plan[0]} would still cost <b className={r.good}>{fmtCurrency((bench - top.total) * k)} {perLabel} less</b>.
                            </>
                          ) : (
                            <> You&apos;re under the default offer and nothing we found is cheaper.</>
                          )
                        )}
                      </InfoTip>
                    </div>
                    )}

                    {!locked && top && worthSwitching && !filtering && (
                      <div className={r.picks}>
                        <span className={r.picksLabel}>Our pick</span>
                        <span>
                          <b>{top.plan[0]}</b> &ldquo;{tidyPlanName(top.plan)}&rdquo;, the cheapest {matches[0] !== top ? "you can get without extra conditions" : isBiz ? "for your business" : "for your home"}{haveBill ? `: about $${Math.round(perYear(bench - top.total)).toLocaleString("en-AU")} a year less than your bill` : ""}.
                          {noStrings ? <> Rather no conditions? <b>{noStrings.plan[0]}</b> is the cheapest without pay-on-time or direct-debit discounts, {fmtCurrency((noStrings.total - top.total) * k)} {perLabel} more.</> : null}
                        </span>
                      </div>
                    )}
                    {lockedTop.length > 0 && (
                      <div className={r.lockedTop}>
                        {lockedTop.map((m, i) => {
                          const diff = bench - m.total;
                          return (
                            <div className={r.lockedRow} key={`locked-${i}`}>
                              <span className={r.lockAvatar} aria-hidden="true"><Icon name="lock" size={20} /></span>
                              <span className={r.info}>
                                <span className={r.nameLine}>
                                  <span className={r.rank}>#{i + 1}</span>
                                  <span className={r.blurBar} style={{ width: `${[62, 48, 70][i % 3]}%` }} aria-hidden="true" />
                                </span>
                                <span className={r.planName}>{i === 0 ? (isBiz ? "The cheapest plan for your business" : "The cheapest plan for your home") : "Plus members see the retailer, plan and rates"}</span>
                              </span>
                              <span className={r.priceCol}>
                                <span className={r.price}>{fmtCurrency(m.total * k)}</span>
                                <span className={r.per}>{perLabel}</span>
                                {diff >= 0.005 && <span className={r.save}>Save {fmtCurrency(diff * k)}</span>}
                              </span>
                            </div>
                          );
                        })}
                        <button type="button" className={r.unlockBtn} onClick={joinScroll}>
                          <Icon name="lock" size={16} /> See the {lockedTop.length} cheapest plans by name
                        </button>
                      </div>
                    )}
                    {filtering && listed.length === 0 && (
                      <p className={r.noMatch}>
                        No plans match those filters.{" "}
                        <button type="button" onClick={() => { setOfferFilter("all"); setTariffFilter("all"); }}>Show all plans</button>
                      </p>
                    )}
                    <div className={r.list}>
                      {shownRows.map((m, i) => {
                        const diff = bench - m.total;
                        const rowKey = m.plan[0] + m.plan[2] + i;
                        const isOpen = expandedKey === rowKey;
                        const isTop = m === top;
                        const offer = offerFor(m.plan);
                        return (
                          <Fragment key={rowKey}>
                          {i === billAt && billMark}
                          <div className={`${r.row} ${isTop ? r.rowTop : ""}`} id={isTop ? "top-plan" : undefined} style={isTop ? { scrollMarginTop: 110 } : undefined}>
                            <button type="button" className={r.rowMain} onClick={() => setExpandedKey((x) => (x === rowKey ? null : rowKey))} aria-expanded={isOpen}>
                              <span className={r.avatar}><RetailerLogo name={m.plan[0]} size={48} square /></span>
                              <span className={r.info}>
                                <span className={r.nameLine}>
                                  {locked && <span className={r.rank}>#{rankOf(m)}</span>}
                                  <b className={r.retailer}>{m.plan[0]}</b>
                                  {isTop && <span className={r.cheapest}>{i === 0 ? "Cheapest" : "Cheapest you can get"}</span>}
                                  {m === noStrings && <span className={r.noStrings}>No strings</span>}
                                  {retailerBest && m === retailerBest && currentRetailer && <span className={r.yours}>{isTop && haveBill ? "Your retailer · new plan" : "Your retailer"}</span>}
                                </span>
                                <span className={r.planName} title={m.plan[2]}>{tidyPlanName(m.plan)}</span>
                                <span className={r.chips}>
                                  {m.plan[3] !== "MARKET" && <span className={r.chipStanding}>Standing offer</span>}
                                  {isEvFriendly(m.plan) && <span className={r.chip}>EV plan</span>}
                                  {solarExportKwh > 0 && m.plan[10] !== null && m.plan[10] > 0 && <span className={r.chip}>Solar credit {(m.plan[10] * 100).toFixed(m.plan[10] * 100 < 0.1 ? 2 : 1)}c</span>}
                                  <OfferDate retailer={m.plan[0]} plan={m.plan[2]} badgeOnly recentDays={7} />
                                  <OfferChips o={offer} />
                                </span>
                                <span className={r.ratesLink}>{isOpen ? "Hide details ▴" : "Rates and conditions ▾"}</span>
                              </span>
                              <span className={r.priceCol}>
                                <span className={r.price}>{fmtCurrency(m.total * k)}</span>
                                <span className={r.per}>{perLabel}</span>
                                <span className={diff >= 0.005 ? r.save : diff <= -0.005 ? r.more : r.same}>
                                  {diff >= 0.005 ? `Save ${fmtCurrency(diff * k)}` : diff <= -0.005 ? `${fmtCurrency(-diff * k)} more` : "Same as now"}
                                </span>
                              </span>
                            </button>
                            {isOpen && (
                              <div className={styles.planRowExpanded}>
                                <p className={r.fullName}>Full plan name: {m.plan[2]}</p>
                                <p className={r.fullName}><OfferDate retailer={m.plan[0]} plan={m.plan[2]} /></p>
                                {myRates ? (
                                  <div className={r.ratesBox}><RatesCompare current={myRates} plan={m.plan} planLabel={m.plan[0]} /></div>
                                ) : (
                                  <RateBreakdown plan={m.plan} solarExportKwh={solarExportKwh} />
                                )}
                                <PriceAddsUp plan={m.plan} usage={{ days, peak: usagePeak, shoulder: usageShoulder, offpeak: usageOffpeak, anytime: usageAnytime, cl: clKwh, solarExportKwh, demandKw: usageSource === "bill" ? demandKw : null }} scale={k} periodLabel={perLabel} />
                                <OfferTerms
                                  o={offer}
                                  retailer={m.plan[0]}
                                  compact
                                  payLateCost={(() => { const d = billDetail(m.plan, usage); return d && d.conditionalDiscount * k >= 0.5 ? `${fmtCurrency(d.conditionalDiscount * k)} ${perLabel}` : null; })()}
                                />
                                {RETAILER_LINKS[m.plan[0]] && (
                                  <a href={RETAILER_LINKS[m.plan[0]]} data-plan={m.plan[2]} data-network={distributor} data-same={haveBill && sameRetailer(currentRetailer, m.plan[0]) ? "1" : undefined} target="_blank" rel="noopener noreferrer" className={styles.rowSwitchLink}>
                                    Go to {m.plan[0]}&apos;s site →
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                          </Fragment>
                        );
                      })}
                      {billAt === -1 && shownRows.length > 0 && !billAfterHidden && billMark}
                    </div>
                    {!locked && listRows.length > ROWS_FIRST && (
                      <div className={r.showRow}>
                        {foldedRows.length > 0 && rowCount < 16 && listRows.length > 16 && (
                          <button type="button" className={r.showAll} onClick={() => setRowCount(16)}>Show the next {Math.min(10, listRows.length - rowCount)} <span aria-hidden="true">▾</span></button>
                        )}
                        {foldedRows.length > 0 && (
                          <button type="button" className={r.showAll} onClick={() => setRowCount(listRows.length)}>Show all {allPlans ? `${listRows.length} plans` : `${new Set(listRows.map((m) => m.plan[0])).size} retailers`} <span aria-hidden="true">▾</span></button>
                        )}
                        {rowCount > ROWS_FIRST && (
                          <button type="button" className={r.showAll} onClick={() => { setRowCount(ROWS_FIRST); document.getElementById("plans-compared")?.scrollIntoView({ block: "start" }); }}>Show the top {ROWS_FIRST} <span aria-hidden="true">▴</span></button>
                        )}
                      </div>
                    )}
                    {hiddenRows.length > 0 && (
                      <MemberLock
                        variant="list"
                        startRank={lockedTop.length + listRows.length + 1}
                        title={`${hiddenRows.length} more ${allPlans ? "plans" : "retailers"} on your network`}
                        body={
                          <>
                            From {fmtCurrency(Math.min(...hiddenRows.map((x) => x.total)) * k)} to {fmtCurrency(Math.max(...hiddenRows.map((x) => x.total)) * k)}{" "}
                            {perLabel}. Plus members see every plan with its rates, and get an email when a cheaper one turns up.
                          </>
                        }
                        cta={`See all ${matches.length} plans`}
                        onJoin={joinScroll}
                        business={isBiz}
                      />
                    )}
                    {billAfterHidden && billMark}
              </section>
              {!free && haveBill && (
                <div className={styles.billNudge}>
                  <b>Based on one bill.</b> These are today&apos;s prices, worked out for the usage on that bill. Plus members get every plan re-priced each morning and a saved result every month, so the
                  answer stays current.
                </div>
              )}
              {billCheck && haveBill && (
                <BillCheckCard
                  check={billCheck}
                  retailer={currentRetailer}
                  facts={{
                    billPlanName,
                    olderVersion: onOlderVersion && todaysVersion ? { planName: todaysVersion.plan[2], perMonth: perMonth(olderVersionGap), perYear: perYear(olderVersionGap) } : null,
                    planIsCurrent: !!todaysVersion && !onOlderVersion,
                    retailerBest: retailerBest
                      ? {
                          planName: isLockedPlan(retailerBest) ? "one of their plans (Plus members see which)" : retailerBest.plan[2],
                          savingPerYear: perYear(bench - retailerBest.total),
                          tariff: retailerBest.plan[5] !== null ? "flat" : retailerBest.plan[6] !== null ? "tou" : null,
                        }
                      : null,
                    retailerCount: isBiz ? new Set(planList.map((p) => p[0])).size : RETAILER_COUNT,
                    worthPerYear: WORTH_SWITCHING_PER_YEAR,
                    money: usageSource === "bill" ? { rates: myRates, distributor, ...usage } : null,
                    plans: isBiz ? planList : undefined,
                  }}
                  fix={{
                    member: !free,
                    joinHref: "#pricing",
                    name: customerName || null,
                    address: [address, suburb, postcode].filter(Boolean).join(", ") || null,
                    nmi: nmiRaw.replace(/\s/g, "") || null,
                    billTotal: haveBill ? bench : null,
                    days,
                  }}
                />
              )}
              {/* One best-plan card (1 Nov 2026): the top row of the list is it. The navy card repeated it. */}
              {retailerBest && top && locked && isLockedPlan(retailerBest) && (
                <div className={styles.stayCard}>
                  <div>
                    <b>Staying with {currentRetailer}?</b> One of the {lockedTop.length} cheapest plans is theirs, at about{" "}
                    {fmtCurrency(retailerBest.total * k)} {perLabel}{haveBill && bench - retailerBest.total > 0.005 ? <> ({fmtCurrency((bench - retailerBest.total) * k)} less than your bill)</> : null}.
                    Plus members see which one, so you can ask {currentRetailer} to move you without changing company.
                  </div>
                </div>
              )}
              {retailerBest && top && !(locked && isLockedPlan(retailerBest)) && (() => {
                const cur = (ratesForm.planName ?? "").trim().toLowerCase();
                const best = retailerBest.plan[2].toLowerCase();
                // Same plan only when the names match closely (not just a shared brand word like "HomeDeal").
                const norm = (x: string) => x.replace(/[^a-z0-9]/g, "");
                const [nc, nb] = [norm(cur), norm(best)];
                const onIt = nc.length > 3 && (nc === nb || ((nb.includes(nc) || nc.includes(nb)) && Math.min(nc.length, nb.length) / Math.max(nc.length, nb.length) >= 0.75));
                const sameAsTop = retailerBest.plan[0] === top.plan[0] && retailerBest.plan[2] === top.plan[2];
                const stayYear = perYear(bench - retailerBest.total);
                const extraYear = perYear(retailerBest.total - top.total);
                const worthStaying = haveBill && !onIt && stayYear >= WORTH_SWITCHING_PER_YEAR;
                return (
                  <div className={`${styles.stayCard} ${worthStaying ? r.stayGood : ""}`}>
                    {worthStaying ? (
                      <>
                        <b className={r.stayHead}>You can save without changing company</b>
                        <div>
                          Ask {currentRetailer} to move you to &ldquo;{retailerBest.plan[2]}&rdquo;. It works out at <b>{fmtCurrency(retailerBest.total * k)} {perLabel}</b>,
                          against {fmtCurrency(bench * k)} on your bill: <b>{fmtCurrency((bench - retailerBest.total) * k)} less</b> (about $
                          {Math.round(stayYear).toLocaleString("en-AU")} a year). Changing plans with your own retailer is usually a quick call or a few taps in their app.
                        </div>
                      </>
                    ) : haveBill && onIt ? (
                      <div>
                        <b>Staying with {currentRetailer}?</b> You&apos;re already on their cheapest plan for you, &ldquo;{retailerBest.plan[2]}&rdquo;.
                      </div>
                    ) : haveBill ? (
                      <div>
                        <b>Staying with {currentRetailer}?</b> Their cheapest plan for you, &ldquo;{retailerBest.plan[2]}&rdquo;, is {fmtCurrency(retailerBest.total * k)} {perLabel},
                        about the same as your bill.
                      </div>
                    ) : (
                      <div>
                        <b>Staying with {currentRetailer}?</b> Their cheapest plan for you is &ldquo;{retailerBest.plan[2]}&rdquo; at {fmtCurrency(retailerBest.total * k)} {perLabel}.
                        If you&apos;re on an older {currentRetailer} plan, ask them to move you to it. No need to change company.
                      </div>
                    )}
                    {!sameAsTop && extraYear > 1 && (
                      <div className={styles.stayNum}>
                        Moving to {locked ? "the cheapest plan" : top.plan[0]} instead saves about <b>${Math.round(extraYear).toLocaleString("en-AU")}</b> a year more.
                      </div>
                    )}
                    {sameAsTop && !worthStaying && haveBill && !onIt && (
                      <div className={styles.stayNum}>{currentRetailer} already has the cheapest plan we found.</div>
                    )}
                  </div>
                );
              })()}

              <div id="pricing" style={{ scrollMarginTop: 90 }} />
              <PricingSection
                email={email}
                onEmailChange={setEmail}
                yearlySaving={top && bench - top.total > 0 ? periodBreakdown(bench - top.total, days).annual : 0}
                bestRetailer={top && !locked ? top.plan[0] : ""}
                profile={subscribeProfile}
              />
              {/* 5 Nov 2026: one decision. The Plus section above is the choice; emailing the result is the soft second option. */}
              {free && (
                <>
                <div className={styles.leadCard} id="email-result">
                  <span className={styles.leadIcon} aria-hidden="true"><Icon name="mail" size={20} /></span>
                  <div className={styles.leadMain}>
                    <h3>Not ready to join? Email me this result</h3>
                    <p>{top && worthSwitching ? <>{top.plan[0]}&apos;s plan and your saving, ready when you switch.</> : "Your result, so it's easy to find later."}</p>
                    {leadStatus === "saved" ? (
                      <p className={styles.leadOk}><Icon name="check" size={15} /> Sent. Check your inbox{wantsAlerts ? ", and we'll tell you if a cheaper plan turns up" : ""}.</p>
                    ) : leadStatus === "notSent" ? (
                      <p className={styles.leadErr}>We saved your result, but the email didn&apos;t go out just now. We&apos;ll try again, or take a screenshot of this page.</p>
                    ) : (
                      <form className={styles.leadForm} onSubmit={handleLeadSubmit}>
                        <input type="email" required aria-label="Your email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                        <button type="submit" className={styles.btnPrimary} disabled={leadStatus === "saving"}>{leadStatus === "saving" ? "Sending…" : "Email me"}</button>
                      </form>
                    )}
                    {leadStatus !== "saved" && (
                      <label className={styles.alertsCheckboxRow}>
                        <input type="checkbox" checked={wantsAlerts} onChange={(e) => setWantsAlerts(e.target.checked)} />
                        Tell me if a cheaper plan turns up (unsubscribe any time)
                      </label>
                    )}
                    {leadStatus !== "saved" && <p className={styles.leadPromise}><Icon name="check" size={14} /> {promiseLine()}</p>}
                    {leadStatus === "error" && <p className={styles.leadErr}>That didn&apos;t send. Please try again in a moment.</p>}
                  </div>
                </div>
                </>
              )}
              {/* The maths and the fine print sit below the Plus card (1 Nov 2026). */}
              <details className={styles.detailsBox}>
                <summary>Every plan we compared, and the maths</summary>
                <div className={styles.detailsInner}>
              {(() => {
                const stay = perYear(bench);
                const go = perYear(top.total);
                const max = Math.max(stay, go, 1);
                const keep = stay - go;
                return (
                  <div className={r.year}>
                    <div className={r.yearTitle}>Your next 12 months</div>
                    <p className={r.yearIntro}>If you use about the same power as {haveBill ? "on this bill" : "we estimated"}.</p>
                    <div className={r.yearRow}>
                      <span className={r.yearLabel}>{haveBill ? "Stay on your current plan" : "Stay on the default offer"}</span>
                      <span className={r.yearTrack}><span className={r.yearStay} style={{ width: `${(stay / max) * 100}%` }} /></span>
                      <b className={r.yearAmt}>${Math.round(stay).toLocaleString("en-AU")}</b>
                    </div>
                    <div className={r.yearRow}>
                      <span className={r.yearLabel}>Switch to {locked ? "the cheapest plan" : top.plan[0]}</span>
                      <span className={r.yearTrack}><span className={r.yearGo} style={{ width: `${(go / max) * 100}%` }} /></span>
                      <b className={r.yearAmt}>${Math.round(go).toLocaleString("en-AU")}</b>
                    </div>
                    <p className={r.yearKeep}>
                      {keep > 1 ? (
                        <>You keep <b>${Math.round(keep).toLocaleString("en-AU")}</b> over the year, about {fmtCurrency(keep / 12)} a month.</>
                      ) : (
                        <>About the same either way.</>
                      )}
                    </p>
                  </div>
                );
              })()}

              <HowWeWorkedItOut
                hideName={locked}
                plan={top.plan}
                usage={usage}
                bench={bench}
                haveBill={haveBill}
                distributor={distributor}
                profile={useEst ? profile : null}
                est={useEst ? est : null}
                priceDate={fmtUpdated()}
              />
                {/* "Before you switch" was removed (5 Nov 2026): signing up is between the customer and the retailer. */}


                </div>
              </details>

              </>)}
              <Disclosures priceDate={fmtUpdated()} />

            </>
          )}

          </>
        )}

        <SiteFooter />
      </div>
    </>
  );
}
