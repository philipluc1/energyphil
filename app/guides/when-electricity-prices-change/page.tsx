import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { findGuide } from "@/lib/guides";
import { PRICE_CYCLE, VDO_CHANGE_2026 } from "@/lib/learnContent";
import GuideShell, { type Source } from "../GuideShell";

const guide = findGuide("when-electricity-prices-change");
export const metadata = pageMeta({ title: guide.title, description: guide.answer, path: `/guides/${guide.slug}` });

const SOURCES: Source[] = [
  { name: "Victorian Government: understanding energy prices and how you are protected", url: "https://www.energy.vic.gov.au/households/understanding-energy-prices-and-how-you-are-protected" },
  { name: "Essential Services Commission: Energy Retail Code of Practice", url: "https://www.esc.vic.gov.au/electricity-and-gas/codes-guidelines-and-policies/energy-retail-code-practice" },
  { name: "Essential Services Commission: changes to Victoria's energy rules", url: "https://www.esc.vic.gov.au/changes-victorias-energy-rules" },
];

export default function WhenPricesChangeGuide() {
  const c = VDO_CHANGE_2026;
  const up = c.average > 0;
  return (
    <GuideShell guide={guide} sources={SOURCES}>
      <h2>1 July: the default offer</h2>
      <p>
        The Victorian Default Offer is the electricity price set by the Essential Services Commission, Victoria&apos;s energy regulator. It&apos;s a safety net
        for anyone who hasn&apos;t chosen a retailer&apos;s market plan, and the benchmark every other plan is compared with. The new price is confirmed around the
        end of May and runs from 1 July to 30 June.
      </p>
      <p>
        From {c.from} it {up ? "rose" : "fell"} by about {Math.abs(c.average)}% on average, around ${c.averageDollars} a year for an average home. It varies by
        network: {c.byNetwork.map((n) => `${n.network} ${n.change > 0 ? "+" : ""}${n.change}%`).join(", ")}.{" "}
        <Link href="/default-offer">More on the default offer</Link>
      </p>

      <h2>Around 1 August: most market plans</h2>
      <p>
        Since 1 July 2020, a Victorian retailer can raise the price of your plan only once a year. For most customers that change comes about a month after
        network costs change, usually around 1 August.
      </p>
      <p>
        So the two dates are linked. The regulator and the networks move on 1 July, and your retailer&apos;s price for your plan usually follows a few weeks later.
      </p>

      <h2>The exceptions</h2>
      <ul>
        <li><b>Fixed-price contracts:</b> your price only changes when the fixed period ends.</li>
        <li><b>Gas:</b> standing-offer gas prices can change no more than once every six months, typically in January and July.</li>
        <li><b>New offers:</b> the once-a-year rule protects the plan you&apos;re on. Retailers still launch new plans, and withdraw old ones, all year. <Link href="/market">See what changed this month</Link>.</li>
      </ul>

      <h2>The warning you&apos;re owed</h2>
      <p>
        Your retailer must give you at least five days&apos; warning before a change that affects your bill, and the notice has to include its best offer for you.
        That notice is the cheapest reminder you&apos;ll get all year to check your plan.
      </p>

      <h2>The yearly timetable</h2>
      <ul>
        {PRICE_CYCLE.map((s) => (
          <li key={s.title}><b>{s.title}:</b> {s.detail} Last time: {s.last}. Next: {s.next}{s.confirmed ? "" : " (expected, from past years)"}.</li>
        ))}
      </ul>

      <h2>What to do with this</h2>
      <p>
        Check your plan at least twice a year: in August, once the new prices are out, and again about six months later. The cheapest plan in August is
        often not the cheapest by January, because new offers keep arriving. <Link href="/electricity">Today&apos;s cheapest plans by network</Link>
      </p>
    </GuideShell>
  );
}
