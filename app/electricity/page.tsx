import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { RECEIVES_RETAILER_FEES } from "@/lib/disclosures";
import { PLUS_NAME } from "@/lib/pricingPlans";
import { AVERAGE_HOME_KWH, answersJsonLd, cheapestEverywhere, dollars, plansAsOf, type QA } from "@/lib/cheapestPlans";
import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import styles from "../components/Comparator.module.css";
import home from "../home.module.css";
import { Answers, CheckCta, Method } from "./CheapestParts";
import s from "./electricity.module.css";

// 21 Dec 2026 (Phil: "I want to win through Google search and AI when customers search").
// The page for "cheapest electricity plans in Victoria": the answer in the first paragraph, dated,
// then the cheapest plan on each network with a link to that network's own page. Worked out from
// the daily plan data (lib/cheapestPlans.ts), so it changes when the plans do.
export const revalidate = 21600;

const asOf = plansAsOf();
const TITLE = `Cheapest electricity plans in Victoria: ${asOf.month}`;

function summary() {
  const all = cheapestEverywhere();
  const best = all.map((c) => c.rows[0]);
  const low = Math.min(...best.map((r) => r.yearly));
  const high = Math.max(...best.map((r) => r.yearly));
  const saveLow = Math.min(...best.map((r) => r.vsDefault));
  const saveHigh = Math.max(...best.map((r) => r.vsDefault));
  return { all, low, high, saveLow, saveHigh, plans: all.reduce((t, c) => t + c.plans, 0), retailers: Math.max(0, ...all.map((c) => c.retailers)) };
}

const d0 = summary();
const DESCRIPTION = d0.all.length
  ? `As at ${asOf.day}, the cheapest electricity plan Utilo prices for an average Victorian home costs ${dollars(d0.low)} to ${dollars(d0.high)} a year depending on your network, ${dollars(d0.saveLow)} to ${dollars(d0.saveHigh)} less than the Victorian Default Offer.`
  : "The cheapest electricity plan on each of Victoria's five power networks, from every retailer's published plans, updated daily.";

export const metadata = pageMeta({ title: TITLE, description: DESCRIPTION, path: "/electricity" });

function questions(d: ReturnType<typeof summary>): QA[] {
  const list = d.all.map((c) => `${c.page.name}: ${c.rows[0].retailer} ${c.rows[0].planName}, about ${dollars(c.rows[0].yearly)} a year`).join("; ");
  return [
    {
      q: "What is the cheapest electricity plan in Victoria?",
      a: `It depends on which of Victoria's five power networks you're on. As at ${asOf.day}, for an average home using ${AVERAGE_HOME_KWH.toLocaleString("en-AU")} kWh a year, the cheapest plan open to new customers on each network, of the ${d.plans.toLocaleString("en-AU")} plans Utilo prices, is: ${list}.`,
    },
    {
      q: "How much can I save by leaving the Victorian Default Offer?",
      a: `As at ${asOf.day}, an average home on the Victorian Default Offer pays ${dollars(d.saveLow)} to ${dollars(d.saveHigh)} a year more than the cheapest plan Utilo prices that it can sign up to, depending on the network.`,
    },
    {
      q: "How do I find out which electricity network I'm on?",
      a: `Your electricity bill names your distributor. Victoria has five: ${d.all.map((c) => `${c.page.name} (${c.page.area})`).join("; ")}. Networks are drawn on a map, not along postcodes, so the bill is the final word.`,
    },
    {
      q: "How often do electricity prices change in Victoria?",
      a: "Retailers publish new offers and change prices all year. The Victorian Default Offer is set by the Essential Services Commission and updated each 1 July. The figures on this page are worked out again every day from the retailers' published plans.",
    },
    {
      q: "Is Utilo paid by energy retailers?",
      a: RECEIVES_RETAILER_FEES
        ? "Utilo discloses any fees it receives from retailers on its pricing page."
        : `No. Utilo takes no commission or fees from retailers, so no plan is ranked higher for payment. The bill check is free; ${PLUS_NAME} is an optional paid membership that re-checks your plan every morning.`,
    },
  ];
}

export default function CheapestElectricityPage() {
  const d = summary();
  const qa = questions(d);
  const jsonLd = answersJsonLd({
    siteUrl: SITE_URL,
    path: "/electricity",
    name: TITLE,
    description: DESCRIPTION,
    crumbs: [{ name: "Utilo", path: "/" }, { name: "Cheapest electricity plans in Victoria", path: "/electricity" }],
    qa,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <SiteHeader active="other" />
      <main className={styles.wrap}>
        <section className={home.pageHead}>
          <p className={s.kicker}>Updated <time dateTime={asOf.iso}>{asOf.day}</time></p>
          <h1 className={s.h1}>Cheapest electricity plans in Victoria</h1>
          {d.all.length > 0 && (
            <p className={styles.lede}>
              As at {asOf.day}, of the {d.plans.toLocaleString("en-AU")} plans we price, the cheapest an average Victorian home can sign up to costs{" "}
              <b>{dollars(d.low)} to {dollars(d.high)} a year</b>, depending on your power network. That is <b>{dollars(d.saveLow)} to {dollars(d.saveHigh)} a year less</b> than
              the Victorian Default Offer.
            </p>
          )}
        </section>

        <section className={s.block} aria-labelledby="by-network">
          <h2 id="by-network">The cheapest plan on each network</h2>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr><th>Network</th><th>Cheapest plan</th><th className={s.num}>A year</th><th className={`${s.num} ${s.hideSm}`}>Default offer</th><th className={s.num}>Saving</th></tr>
              </thead>
              <tbody>
                {d.all.map((c) => (
                  <tr key={c.page.slug}>
                    <td><Link href={`/electricity/${c.page.slug}`}>{c.page.name}</Link></td>
                    <td><b>{c.rows[0].retailer}</b><span className={s.plan}>{c.rows[0].planName}</span></td>
                    <td className={s.num}>{dollars(c.rows[0].yearly)}</td>
                    <td className={`${s.num} ${s.hideSm}`}>{dollars(c.defaultOffer)}</td>
                    <td className={`${s.num} ${s.save}`}>{dollars(c.rows[0].vsDefault)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={s.note}>
            For an average home: {AVERAGE_HOME_KWH.toLocaleString("en-AU")} kWh a year, single rate, no solar. A year, GST included. Saving: the Victorian Default
            Offer minus the cheapest plan open to new customers. We priced {d.plans.toLocaleString("en-AU")} plans from {d.retailers} retailers: the plans retailers publish
            in their public data feeds, which is not every plan in the market.
          </p>
        </section>

        <section className={s.block} aria-labelledby="networks">
          <h2 id="networks">Which network am I on?</h2>
          <p>Your network (distributor) owns the poles and wires in your street. You can&apos;t choose it, and it decides which plans and prices you can get. It&apos;s named on your bill.</p>
          <ul className={s.networks}>
            {d.all.map((c) => (
              <li key={c.page.slug}>
                <Link href={`/electricity/${c.page.slug}`}>{c.page.name}</Link>
                <span>{c.page.area.charAt(0).toUpperCase() + c.page.area.slice(1)}. Top {Math.min(10, c.rows.length)} retailers, from {dollars(c.rows[0].yearly)} a year.</span>
              </li>
            ))}
          </ul>
        </section>

        <CheckCta />
        <Answers qa={qa} />
        <Method asOfDay={asOf.day} />

        <p className={s.more}>
          More: <Link href="/loyalty-tax">what staying put costs</Link> · <Link href="/default-offer">the Victorian Default Offer explained</Link> ·{" "}
          <Link href="/market">what changed in the market this month</Link> · <Link href="/gas">check a gas bill</Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
