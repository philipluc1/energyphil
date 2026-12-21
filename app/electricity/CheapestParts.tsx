import Link from "next/link";
import { DATA_FACTS } from "@/lib/dataPolicy";
import { RECEIVES_RETAILER_FEES } from "@/lib/disclosures";
import { PLUS_NAME } from "@/lib/pricingPlans";
import { AVERAGE_HOME_KWH, type QA } from "@/lib/cheapestPlans";
import s from "./electricity.module.css";

// The parts the Victoria page and the five network pages share (21 Dec 2026).
// Plain questions with plain, dated answers; the method; and the way into the free check.

/** Questions and answers, shown as ordinary text so anyone (or anything) reading the page gets the same words. */
export function Answers({ qa }: { qa: QA[] }) {
  return (
    <section className={s.block} aria-labelledby="answers">
      <h2 id="answers">Quick answers</h2>
      <dl className={s.qa}>
        {qa.map((x) => (
          <div key={x.q}>
            <dt>{x.q}</dt>
            <dd>{x.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function CheckCta() {
  return (
    <section className={s.cta} aria-label="Your own number">
      <h2>An average home isn&apos;t your home</h2>
      <p>The cheapest plan changes with how much power you use and when. Snap your bill and see every plan priced on your own usage and rates, free. {PLUS_NAME} then re-checks it every morning.</p>
      <div className={s.ctaBtns}>
        <Link href="/check" className={s.primary}>Check my bill, free</Link>
        <Link href="/learn" className={s.ghost}>How it works</Link>
      </div>
    </section>
  );
}

export function Method({ asOfDay }: { asOfDay: string }) {
  return (
    <section className={s.block} aria-labelledby="method">
      <h2 id="method">How we work it out</h2>
      <ul className={s.method}>
        <li>Plans: {DATA_FACTS.source} These figures use plans as at {asOfDay} and are worked out again every day. A plan a retailer doesn&apos;t publish in its feed isn&apos;t here, so this is not every plan in the market.</li>
        <li>Average home: {AVERAGE_HOME_KWH.toLocaleString("en-AU")} kWh a year on a single rate, no solar and no controlled load. It&apos;s the usage the Essential Services Commission uses for the Victorian Default Offer.</li>
        <li>Price: {DATA_FACTS.howPriced} All prices are a year, GST included.</li>
        <li>Not in the price: {DATA_FACTS.notIncluded}</li>
        <li>Left out of the ranking: plans only some people can get (members-only, existing customers, homes with a battery), and wholesale-price plans that need a paid membership, because their rates move with the spot market.</li>
        <li>One row per retailer: its cheapest plan that is open to new customers.{RECEIVES_RETAILER_FEES ? "" : " Utilo is independent and takes no money from retailers, so no plan is ranked higher for a fee."}</li>
      </ul>
      <p className={s.note}>Media and researchers: you&apos;re welcome to use these figures with a link to this page. Prices can change at any time: confirm with the retailer before you switch.</p>
    </section>
  );
}
