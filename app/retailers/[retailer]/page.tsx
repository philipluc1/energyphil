import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { AVERAGE_HOME_KWH, answersJsonLd, dollars, plansAsOf, type QA } from "@/lib/cheapestPlans";
import { RETAILER_PAGES_LIVE, findRetailer, ordinal, retailerSummaries, type RetailerSummary } from "@/lib/retailerPages";
import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";
import styles from "../../components/Comparator.module.css";
import home from "../../home.module.css";
import { Answers, CheckCta, Method } from "../../electricity/CheapestParts";
import s from "../../electricity/electricity.module.css";

// 21 Dec 2026: one page per retailer, e.g. /retailers/agl. Switched off in lib/retailerPages.ts
// until the daily pull reads every plan: while it's off there are no addresses and each one is a 404.
export const revalidate = 21600;
export const dynamicParams = false;

export function generateStaticParams() {
  return RETAILER_PAGES_LIVE ? retailerSummaries().map((r) => ({ retailer: r.slug })) : [];
}

type Props = { params: Promise<{ retailer: string }> };
const asOf = plansAsOf();
const titleFor = (name: string) => `${name} electricity plans in Victoria: prices and ranking, ${asOf.month}`;

function range(r: RetailerSummary) {
  const yearly = r.networks.map((n) => n.row.yearly);
  const ranks = r.networks.map((n) => n.row.rank);
  return { low: Math.min(...yearly), high: Math.max(...yearly), best: Math.min(...ranks), worst: Math.max(...ranks), of: Math.max(...r.networks.map((n) => n.of)) };
}

function describe(r: RetailerSummary): string {
  const x = range(r);
  return `As at ${asOf.day}, ${r.name}'s cheapest electricity plan that Utilo prices for an average Victorian home costs ${dollars(x.low)} to ${dollars(x.high)} a year depending on the network, ranking ${ordinal(x.best)} to ${ordinal(x.worst)} of ${x.of} retailers.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { retailer } = await params;
  const r = RETAILER_PAGES_LIVE ? findRetailer(retailer) : undefined;
  if (!r) return {};
  return pageMeta({ title: titleFor(r.name), description: describe(r), path: `/retailers/${r.slug}` });
}

function questions(r: RetailerSummary): QA[] {
  const x = range(r);
  const kwh = AVERAGE_HOME_KWH.toLocaleString("en-AU");
  const best = [...r.networks].sort((a, b) => a.row.rank - b.row.rank)[0];
  return [
    {
      q: `Is ${r.name} cheap for electricity in Victoria?`,
      a: `As at ${asOf.day}, for an average home using ${kwh} kWh a year, ${r.name}'s cheapest plan that Utilo prices ranks ${ordinal(x.best)} to ${ordinal(x.worst)} of the ${x.of} retailers we compare, depending on the network. Its best showing is ${ordinal(best.row.rank)} on ${best.page.name}.`,
    },
    {
      q: `What is ${r.name}'s cheapest electricity plan?`,
      a: `As at ${asOf.day}, of the ${r.name} plans Utilo prices, the cheapest for an average home is: ${r.networks.map((n) => `${n.page.name}: ${n.row.planName}, about ${dollars(n.row.yearly)} a year`).join("; ")}.`,
    },
    {
      q: `How do I know if ${r.name} is the cheapest for me?`,
      a: "An average home is only a guide. The ranking changes with how much power you use, when you use it, and whether you have solar or controlled load. Utilo's free check prices every plan we track against your own bill.",
    },
  ];
}

export default async function RetailerPage({ params }: Props) {
  const { retailer } = await params;
  const r = RETAILER_PAGES_LIVE ? findRetailer(retailer) : undefined;
  if (!r) notFound();
  const x = range(r);
  const qa = questions(r);
  const path = `/retailers/${r.slug}`;
  const jsonLd = answersJsonLd({
    siteUrl: SITE_URL, path, name: titleFor(r.name), description: describe(r),
    crumbs: [{ name: "Utilo", path: "/" }, { name: "Cheapest electricity plans in Victoria", path: "/electricity" }, { name: r.name, path }],
    qa,
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <SiteHeader active="other" />
      <main className={styles.wrap}>
        <section className={home.pageHead}>
          <p className={s.kicker}><Link href="/electricity">Victoria</Link> › {r.name} · updated <time dateTime={asOf.iso}>{asOf.day}</time></p>
          <h1 className={s.h1}>{r.name} electricity plans in Victoria</h1>
          <p className={styles.lede}>
            As at {asOf.day}, {r.name}&apos;s cheapest plan that we price for an average home costs <b>{dollars(x.low)} to {dollars(x.high)} a year</b>, depending on
            your network. That ranks <b>{ordinal(x.best)} to {ordinal(x.worst)}</b> of the {x.of} retailers we compare.
          </p>
        </section>

        <section className={s.block} aria-labelledby="by-network">
          <h2 id="by-network">{r.name}&apos;s cheapest plan on each network</h2>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead><tr><th>Network</th><th>Plan</th><th className={s.num}>A year</th><th className={`${s.num} ${s.hideSm}`}>vs default offer</th><th className={s.num}>Rank</th></tr></thead>
              <tbody>
                {r.networks.map((n) => (
                  <tr key={n.page.slug}>
                    <td><Link href={`/electricity/${n.page.slug}`}>{n.page.name}</Link></td>
                    <td><span className={s.plan}>{n.row.planName}</span></td>
                    <td className={s.num}>{dollars(n.row.yearly)}</td>
                    <td className={`${s.num} ${s.hideSm} ${n.row.vsDefault > 0 ? s.save : ""}`}>{n.row.vsDefault > 0 ? `${dollars(n.row.vsDefault)} less` : n.row.vsDefault < 0 ? `${dollars(-n.row.vsDefault)} more` : "Same"}</td>
                    <td className={s.num}>{ordinal(n.row.rank)} of {n.of}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={s.note}>
            For an average home: {AVERAGE_HOME_KWH.toLocaleString("en-AU")} kWh a year, single rate, no solar. A year, GST included. The plans are the ones {r.name}{" "}
            publishes in its public data feed that are open to new customers, which may not be every plan it sells. Rank: against each other retailer&apos;s cheapest open plan.
          </p>
        </section>

        <CheckCta />
        <Answers qa={qa} />
        <Method asOfDay={asOf.day} />
        <p className={s.more}>More: <Link href="/electricity">cheapest plans across Victoria</Link> · <Link href="/market">what changed in the market this month</Link></p>
      </main>
      <SiteFooter />
    </>
  );
}
