import { pageMeta } from "@/lib/seo";
import { GAS_PLANS } from "@/lib/gasPlans";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import Image from "next/image";
// 15 Dec 2026 (Phil's own photo): powerlines at sunset behind the navy intro. Upright, camera details removed.
import heroPhoto from "@/public/images/hero/powerlines.jpg";
import Link from "next/link";
import { PLANS } from "@/lib/plans";
import { ABOUT, hasFounderStory } from "@/lib/about";
import { WORTH_SWITCHING_PER_YEAR } from "@/lib/dataPolicy";
import { PLUS_NAME, perWeekWords } from "@/lib/pricingPlans";
import { marketActivity } from "@/lib/marketActivity";
import { typicalHouseholdExample } from "@/lib/savings";
import SiteHeader from "./components/SiteHeader";
import Wordmark from "./components/Wordmark";
import Testimonials from "./components/Testimonials";
import AppComing from "./components/AppComing";
import StateWaitlist from "./components/StateWaitlist";
import Icon from "./components/Icon";
import CountUp from "./components/CountUp";
import InfoTip from "./components/InfoTip";
import SourceBanner from "./components/SourceBanner";
import PlanBand from "./components/PlanBand";
import JoinDirect from "./components/JoinDirect";
import PostcodeStart from "./components/PostcodeStart";
import { StepsVisual } from "./learn/LearnVisuals";
import h from "./home3.module.css";
import SiteFooter from "./components/SiteFooter";

// 7 Nov 2026: the Google snippet. A title under 60 characters that says what you get, and a
// description that reads like the page (Google swaps in footer text when the two don't match).
// 21 Dec 2026: the title now uses the words people type ("compare electricity and gas plans in
// Victoria"), not "bill check", which nobody searches for.
export const metadata = pageMeta({
  title: "Compare electricity and gas plans in Victoria | Utilo",
  description: "Compare Victorian electricity and gas plans against your own bill. Snap your bill and see the cheapest plan for your home in about a minute. Free, no account, no calls.",
  path: "/",
  absoluteTitle: true,
});

const RETAILER_COUNT = new Set(PLANS.map((p) => p[0])).size;
const money = (n: number) => "$" + Math.round(n).toLocaleString("en-AU");

// Re-render a few times a day so the "last 30 days" board stays current between deploys.
export const revalidate = 21600;

// Who we are, for search engines (Google's "Organization" and "WebSite").
// Business details are added automatically once they're filled in lib/about.ts.
function structuredData() {
  const org: Record<string, unknown> = {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: ABOUT.businessName || SITE_NAME,
    alternateName: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/icon`,
    description: "Independent electricity and gas plan comparison for Victorian households, priced against your own bill.",
    areaServed: { "@type": "State", name: "Victoria, Australia" },
  };
  if (ABOUT.contactEmail) org.email = ABOUT.contactEmail;
  if (ABOUT.abn) org.taxID = `ABN ${ABOUT.abn}`;
  const sameAs = Object.values(ABOUT.socials).filter((u) => /^https:\/\//.test(u));
  if (sameAs.length) org.sameAs = sameAs;
  return {
    "@context": "https://schema.org",
    "@graph": [
      org,
      // The site name Google shows above the title (7 Nov 2026): "Utilo", not "utilo.com.au".
      { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: SITE_NAME, alternateName: ["Utilo Australia", "utilo.com.au"], url: SITE_URL, inLanguage: "en-AU", publisher: { "@id": `${SITE_URL}/#organization` } },
      {
        "@type": "WebApplication",
        name: "Utilo bill check",
        url: `${SITE_URL}/check`,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web",
        description: "Upload a Victorian electricity or gas bill and see which plan is cheapest for your home.",
        offers: { "@type": "Offer", price: "0", priceCurrency: "AUD" },
      },
    ],
  };
}

export default function Home() {
  const ex = typicalHouseholdExample();
  const bench = Math.round(ex.annualBench);
  const best = Math.round(ex.annualBest);
  const market = marketActivity({ days: 30 });
  const changed = market.newOffers + market.priceChanges;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData()).replace(/</g, "\\u003c") }} />
      <SiteHeader active="other" still />

        {/* 1. The intro (11 Nov 2026, Phil; full width 12 Nov): the animated logo, as in the logo video, then the two
            ways to start in the middle of the screen. Everything else is a scroll away. */}
        <section className={h.intro} aria-labelledby="home-h1">
          <Image src={heroPhoto} alt="" fill priority placeholder="blur" sizes="100vw" className={h.introPhoto} />
          <div className={h.introInner}>
          <div className={h.introLogo}><Wordmark ink="#FFFFFF" animate="hero" /></div>
          {/* 20 Dec 2026: the headline says what you do and what you get; the line under it leads with
              the one thing the big comparison sites can't say. */}
          <h1 id="home-h1" className={h.introH1}>
            Snap your power bill. <span className={h.introAccent}>See every cheaper plan.</span>
          </h1>
          {/* 21 Dec 2026: the line under the headline carries the words people search for, then the difference. */}
          <p className={h.introSub}>Compare Victorian electricity and gas plans on your own bill. Independent: <b>$0 from retailers</b>.</p>
          <div className={h.introCard}>
            {/* 12 Nov 2026 (Phil): "Upload" on a computer; "Snap or upload" on a phone. */}
            <Link href="/check" className={h.primary}>
              <span className={h.onDesk}><Icon name="upload" size={20} /> Upload my bill, free</span>
              <span className={h.onPhone}><Icon name="camera" size={20} /> Snap or upload my bill, free</span>
            </Link>
            {/* 20 Dec 2026: what happens to the photo, right under the button. Same promise as the Privacy Policy. */}
            <p className={h.introPrivacy}>
              <Icon name="lock" size={16} />
              <span><b>We don&apos;t keep your bill photo.</b> Only the numbers read from it, never shared with retailers.</span>
            </p>
            {/* No bill to hand: the postcode, then a few questions. */}
            <div className={h.pcStart}><PostcodeStart /></div>
            {/* 20 Dec 2026: the business door is a button, not a small link under the fine print. */}
            <Link href="/business" className={h.introBizBtn}><Icon name="store" size={18} /> Business? Check your business power <span aria-hidden="true">→</span></Link>
            <p className={h.introFine}>Power or gas, photo or PDF. <b>Proudly Australian, here to help homes and small businesses stop overpaying.</b></p>
          </div>
          {/* 14 Nov 2026 (Phil): the live numbers, one slim row in the navy on phone and desktop. */}
          <ul className={h.liveRow} aria-label="Utilo today">
            <li><b><CountUp value={PLANS.length + GAS_PLANS.length} /></b><span className={h.liveLbl}>plans</span></li>
            <li><b><CountUp value={RETAILER_COUNT} /></b><span className={h.liveLbl}>retailers</span></li>
            <li><b><span className={h.liveDot} aria-hidden="true" />Daily</b><span className={h.liveLbl}>price checks</span></li>
            {market.ready && changed > 0 && (
              <li><Link href="/market"><b><CountUp value={changed} /></b><span className={h.liveLbl}>30-day changes</span></Link></li>
            )}
          </ul>
          <a href="#steps" className={h.scrollCue}>
            How it works <span aria-hidden="true">↓</span>
          </a>
          </div>
        </section>

      <main className={h.page}>
        <SourceBanner />

        {/* 20 Dec 2026: who is behind Utilo, straight after the first screen. No photo: an initial instead.
            Shown once lib/about.ts has a name and a story. */}
        {hasFounderStory && (
          <section className={h.section} aria-labelledby="founder-h2">
            <div className={h.founder}>
              {ABOUT.photo ? (
                <div className={h.founderPhoto}><Image src={ABOUT.photo} alt={ABOUT.founderName} width={120} height={120} /></div>
              ) : (
                <div className={h.founderInitial} aria-hidden="true">{ABOUT.founderName.charAt(0)}</div>
              )}
              <div>
                <p className={h.founderKicker}>A note from the person behind {SITE_NAME}</p>
                <h2 id="founder-h2" className={h.h2}>Hi, I&apos;m {ABOUT.founderName}.</h2>
                {ABOUT.story.map((para, i) => <p key={i} className={h.story}>{para}</p>)}
                {ABOUT.contactEmail && (
                  <p className={h.story}>Got a question? Email <a href={`mailto:${ABOUT.contactEmail}`}>{ABOUT.contactEmail}</a> and I&apos;ll answer it myself.</p>
                )}
                <p className={h.sign}>{ABOUT.founderName}, {ABOUT.founderRole}{ABOUT.location ? ` · ${ABOUT.location}` : ""}</p>
              </div>
            </div>
          </section>
        )}

        {/* 3. How it works, as pictures. */}
        <section id="steps" className={h.section} data-motion="" data-stagger="h2, li">
          <h2 className={h.h2}>Three Easy Steps</h2>
          <StepsVisual />
        </section>

        {/* 3a. What a check shows (moved down from the top, 11 Nov 2026). */}
        <section className={`${h.section} ${h.exampleSec}`} data-motion="">
          <h2 className={h.h2}>What you&apos;ll see</h2>
          <div className={h.exampleWrap}>
            {/* A bill being read, line by line: what the check does, as a picture. Example figures, labelled. */}
            <div className={h.heroArt} aria-label="Example: a typical home's quarterly bill, checked">
              <div className={h.readCard}>
                <div className={h.readHead}>
                  <span className={h.readTitle}><Icon name="camera" size={14} /> Reading your bill</span>
                  <span className={h.readTag}>Example</span>
                </div>
                <div className={h.readScan} aria-hidden="true" />
                <dl className={h.readRows}>
                  <div><dt>Period</dt><dd>91 days</dd></div>
                  <div><dt>Usage</dt><dd>{Math.round(ex.annualUsageKwh * 91 / 365).toLocaleString("en-AU")} kWh</dd></div>
                  <div><dt>Retailers compared</dt><dd>{RETAILER_COUNT}</dd></div>
                  <div className={h.readRule} />
                  <div><dt>Your bill</dt><dd>{money(bench * 91 / 365)}</dd></div>
                  <div className={h.readBest}><dt>Cheapest plan</dt><dd>{money(best * 91 / 365)} <span aria-hidden="true">✓</span></dd></div>
                </dl>
                <div className={h.readSave}><span>You save</span><b>{money(Math.max(0, bench - best))} a year</b></div>
                <div className={h.readFoot}><Icon name="refresh" size={14} /> Re-checked every morning with {PLUS_NAME}</div>
              </div>
              <span className={h.rcFoot}>
                Typical home, 4,000 kWh a year, on the default offer
                <InfoTip label="About this example">Averaged across Victoria&apos;s five networks on today&apos;s prices, single-rate plans, pay-on-time discounts included. Your bill gives your own number.</InfoTip>
              </span>
            </div>
          </div>
        </section>

        {/* 4. Utilo Plus, front and centre, with direct checkout. */}
        <PlanBand
          id="plus"
          title="Stop paying the loyalty tax."
          intro={<>We watch your power and gas every day, from your own bill, for {perWeekWords()}.</>}
          cards={<JoinDirect cancelPath="/" />}
        />

        {/* 4a. Reviews from members (12 Nov 2026): real ones only, added on the owner dashboard. */}
        <Testimonials />

        {/* 5. Questions, folded. */}
        <section className={h.section} data-motion="" data-stagger="h2, details">
          <h2 className={h.h2}>Quick answers</h2>
          <div className={h.faq}>
            <details>
              <summary>Is the check really free?</summary>
              <p>Yes, every time. You see how much you&apos;d save and every plan by name, and you can email yourself the result. Your first bill photo is free; after that, one free photo a quarter with your email (or type the numbers in, always free). {PLUS_NAME} keeps watching after that: every plan re-checked each morning, and a warning before your discount ends.</p>
            </details>
            <details>
              <summary>How do you make money?</summary>
              <p>From {PLUS_NAME}, and nothing else. We take no money from retailers, so every plan is priced with the same formula.</p>
            </details>
            <details>
              <summary>What does {PLUS_NAME} do that the free check doesn&apos;t?</summary>
              <p>It re-prices every plan against your bill each morning, emails you only when switching saves {money(WORTH_SWITCHING_PER_YEAR)}+ a year, and warns you a month before a discount or fixed price ends.</p>
            </details>
            <details>
              <summary>Where do the prices come from?</summary>
              <p>Retailers&apos; own published plans (the Consumer Data Right feeds, the same source as Energy Made Easy), pulled every day. <Link href="/learn#data">More on our data</Link></p>
            </details>
            <details>
              <summary>How is this different from Victorian Energy Compare?</summary>
              <p>It finds the best deal on the day. We start from a photo of your bill and keep checking after. Using both is a good idea. <Link href="/learn#compare">Side by side</Link></p>
            </details>
            <details>
              <summary>Not in Victoria?</summary>
              <div className={h.waitlist}><StateWaitlist compact /></div>
            </details>
          </div>
        </section>

        {/* 5a. iPhone and Android apps, coming (12 Nov 2026). */}
        <AppComing />

        <SiteFooter />
      </main>
    </>
  );
}
