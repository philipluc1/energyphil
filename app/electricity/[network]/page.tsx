import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { AVERAGE_HOME_KWH, NETWORK_PAGES, ROWS_SHOWN, answersJsonLd, centsPerKwh, cheapestOn, dollars, findNetworkPage, plansAsOf, type NetworkCheapest, type QA } from "@/lib/cheapestPlans";
import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";
import styles from "../../components/Comparator.module.css";
import home from "../../home.module.css";
import { Answers, CheckCta, Method } from "../CheapestParts";
import s from "../electricity.module.css";

// 21 Dec 2026: one page per Victorian power network: /electricity/powercor and so on.
// "Cheapest electricity plans on <network>", answered in the first paragraph and dated, then the
// ten cheapest retailers for an average home. The five addresses are fixed (lib/cheapestPlans.ts);
// anything else is a 404. Built from the daily plan data, so the pages change when the plans do.
export const revalidate = 21600;
export const dynamicParams = false;

export function generateStaticParams() {
  return NETWORK_PAGES.map((n) => ({ network: n.slug }));
}

type Props = { params: Promise<{ network: string }> };

const asOf = plansAsOf();
const titleFor = (name: string) => `Cheapest electricity plans on ${name}: ${asOf.month}`;

function describe(c: NetworkCheapest): string {
  const top = c.rows[0];
  return `As at ${asOf.day}, the cheapest electricity plan Utilo prices on the ${c.page.name} network for an average home is ${top.retailer}'s ${top.planName}, about ${dollars(top.yearly)} a year: ${dollars(top.vsDefault)} less than the Victorian Default Offer.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { network } = await params;
  const page = findNetworkPage(network);
  if (!page) return {};
  const c = cheapestOn(page.network);
  return pageMeta({
    title: titleFor(page.name),
    description: c ? describe(c) : `The cheapest electricity plans on the ${page.name} network, from every retailer's published plans, updated daily.`,
    path: `/electricity/${page.slug}`,
  });
}

function questions(c: NetworkCheapest): QA[] {
  const name = c.page.name;
  const top = c.rows[0];
  const three = c.rows.slice(0, 3).map((r) => `${r.retailer} (${dollars(r.yearly)} a year)`);
  const kwh = AVERAGE_HOME_KWH.toLocaleString("en-AU");
  return [
    {
      q: `What is the cheapest electricity plan on the ${name} network?`,
      a: `As at ${asOf.day}, of the ${c.plans.toLocaleString("en-AU")} plans from ${c.retailers} retailers that Utilo prices on the ${name} network, the cheapest an average home can sign up to is ${top.retailer}'s ${top.planName}, at about ${dollars(top.yearly)} a year for ${kwh} kWh. That is ${dollars(top.vsDefault)} a year less than the Victorian Default Offer.`,
    },
    {
      q: `Who are the cheapest electricity retailers on ${name}?`,
      a: `For an average home, the cheapest retailers Utilo prices on the ${name} network as at ${asOf.day} are ${three.length > 1 ? `${three.slice(0, -1).join(", ")} and ${three[three.length - 1]}` : three[0]}, each on its cheapest plan open to new customers.`,
    },
    {
      q: `How much is the Victorian Default Offer on ${name}?`,
      a: `The Victorian Default Offer on the ${name} network is $${c.defaultRates.supply.toFixed(2)} a day plus ${centsPerKwh(c.defaultRates.usage)} per kWh, GST included: about ${dollars(c.defaultOffer)} a year for a home using ${kwh} kWh.`,
    },
    {
      q: `Which areas does ${name} supply?`,
      a: `${name} supplies ${c.page.area}. Networks are drawn on a map, not along postcodes, so check your bill: it names your distributor.`,
    },
    {
      q: "Is the cheapest plan for an average home the cheapest for me?",
      a: "Not always. The ranking changes with how much power you use, when you use it, and whether you have solar or controlled load. Utilo's free check prices every plan against your own bill, from a photo of it.",
    },
  ];
}

export default async function NetworkCheapestPage({ params }: Props) {
  const { network } = await params;
  const page = findNetworkPage(network);
  if (!page) notFound();
  const c = cheapestOn(page.network);
  if (!c) notFound();
  const top = c.rows[0];
  const rows = c.rows.slice(0, ROWS_SHOWN);
  const qa = questions(c);
  const path = `/electricity/${page.slug}`;
  const jsonLd = answersJsonLd({
    siteUrl: SITE_URL,
    path,
    name: titleFor(page.name),
    description: describe(c),
    crumbs: [
      { name: "Utilo", path: "/" },
      { name: "Cheapest electricity plans in Victoria", path: "/electricity" },
      { name: page.name, path },
    ],
    qa,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <SiteHeader active="other" />
      <main className={styles.wrap}>
        <section className={home.pageHead}>
          <p className={s.kicker}>
            <Link href="/electricity">Victoria</Link> › {page.name} · updated <time dateTime={asOf.iso}>{asOf.day}</time>
          </p>
          <h1 className={s.h1}>Cheapest electricity plans on the {page.name} network</h1>
          <p className={styles.lede}>
            As at {asOf.day}, of the {c.plans.toLocaleString("en-AU")} plans we price on {page.name}, the cheapest an average home can sign up to is{" "}
            <b>{top.retailer}&apos;s {top.planName}</b>, at about <b>{dollars(top.yearly)} a year</b>. That is <b>{dollars(top.vsDefault)} a year less</b> than the
            Victorian Default Offer ({dollars(c.defaultOffer)}).
          </p>
        </section>

        <section className={s.block} aria-labelledby="ranking">
          <h2 id="ranking">The {rows.length} cheapest retailers on {page.name}</h2>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr><th className={s.rank}>#</th><th>Retailer and plan</th><th className={s.num}>A year</th><th className={s.num}>vs default offer</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.retailer}>
                    <td className={s.rank}>{r.rank}</td>
                    <td><b>{r.retailer}</b><span className={s.plan}>{r.planName}</span></td>
                    <td className={s.num}>{dollars(r.yearly)}</td>
                    <td className={`${s.num} ${r.vsDefault > 0 ? s.save : ""}`}>{r.vsDefault > 0 ? `${dollars(r.vsDefault)} less` : r.vsDefault < 0 ? `${dollars(-r.vsDefault)} more` : "Same"}</td>
                  </tr>
                ))}
                <tr className={s.vdoRow}>
                  <td className={s.rank} />
                  <td><b>Victorian Default Offer</b><span className={s.plan}>The price set by the Essential Services Commission</span></td>
                  <td className={s.num}>{dollars(c.defaultOffer)}</td>
                  <td className={s.num}>–</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className={s.note}>
            For an average home: {AVERAGE_HOME_KWH.toLocaleString("en-AU")} kWh a year, single rate, no solar. A year, GST included. One row per retailer: its cheapest plan
            open to new customers. We priced {c.plans.toLocaleString("en-AU")} plans from {c.retailers} retailers on {page.name}: the plans retailers publish in their
            public data feeds, which is not every plan in the market.
          </p>
        </section>

        <section className={s.block} aria-labelledby="default-offer">
          <h2 id="default-offer">The default offer on {page.name}</h2>
          <p>
            The Victorian Default Offer on the {page.name} network is <b>${c.defaultRates.supply.toFixed(2)} a day</b> plus <b>{centsPerKwh(c.defaultRates.usage)} per kWh</b>, GST
            included: about {dollars(c.defaultOffer)} a year for an average home. It&apos;s the regulated price for anyone who hasn&apos;t chosen a retailer&apos;s market plan, and the
            benchmark every other plan is measured against. <Link href="/default-offer">More on the default offer</Link>
          </p>
        </section>

        <section className={s.block} aria-labelledby="area">
          <h2 id="area">Where {page.name} supplies</h2>
          <p>
            {page.name} supplies {page.area}. Networks are drawn on a map, not along postcodes, so check your bill: it names your distributor. On another network?{" "}
            {NETWORK_PAGES.filter((n) => n.slug !== page.slug).map((n, i, arr) => (
              <span key={n.slug}><Link href={`/electricity/${n.slug}`}>{n.name}</Link>{i < arr.length - 1 ? ", " : "."}</span>
            ))}
          </p>
        </section>

        <CheckCta />
        <Answers qa={qa} />
        <Method asOfDay={asOf.day} />

        <p className={s.more}>
          More: <Link href="/electricity">cheapest plans across Victoria</Link> · <Link href="/loyalty-tax">what staying put costs</Link> ·{" "}
          <Link href="/market">what changed in the market this month</Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
