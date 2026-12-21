import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { findGuide } from "@/lib/guides";
import GuideShell, { type Source } from "../GuideShell";

const guide = findGuide("when-your-energy-contract-ends");
export const metadata = pageMeta({ title: guide.title, description: guide.answer, path: `/guides/${guide.slug}` });

const SOURCES: Source[] = [
  { name: "Essential Services Commission: ensuring contracts are clear and fair", url: "https://www.esc.vic.gov.au/electricity-and-gas/inquiries-studies-and-reviews/electricity-and-gas-retail-markets-review-implementation-2018/ensuring-contracts-are-clear-and-fair-2019" },
  { name: "Essential Services Commission: changes to Victoria's energy rules", url: "https://www.esc.vic.gov.au/changes-victorias-energy-rules" },
  { name: "Victorian Government: understanding energy prices and how you are protected", url: "https://www.energy.vic.gov.au/households/understanding-energy-prices-and-how-you-are-protected" },
];

export default function ContractEndsGuide() {
  return (
    <GuideShell guide={guide} sources={SOURCES}>
      <h2>Discounts now have to last the whole contract</h2>
      <p>
        The old trick was a big discount for twelve months on a contract that carried on afterwards at full price. Victoria ended that. On contracts signed from
        1 July 2020, any discount, credit or rebate must last for the entire length of the contract. From 1 July 2026 the same applies to older contracts: a
        benefit that is still active must run until the contract ends.
      </p>

      <h2>What happens at the end of a fixed term</h2>
      <p>
        If your electricity contract has a fixed term and you don&apos;t choose another plan when it ends, your retailer must move you onto the Victorian Default
        Offer. For gas, which has no default offer, the retailer moves you to its best offer instead.
      </p>
      <p>
        The default offer is a fair, regulated price, but it is rarely the cheapest one. <Link href="/electricity">Today&apos;s cheapest plans by network</Link> show
        the gap.
      </p>

      <h2>If your contract has no end date</h2>
      <p>
        Many plans simply continue. Your discount stays, but the price underneath it can still be changed once a year, usually around 1 August, and newer
        customers may be offered better plans than yours. This is the quiet way people end up overpaying.{" "}
        <Link href="/guides/when-electricity-prices-change">When prices change</Link>
      </p>

      <h2>New protection if you&apos;ve stayed put for years</h2>
      <p>
        From 1 July 2026, if you&apos;ve been on the same plan for more than four years, your retailer must check at least once a year that you&apos;re paying a
        reasonable price. If you&apos;re not, it must lower your tariff or move you to a cheaper plan.
      </p>
      <p>
        &ldquo;Reasonable&rdquo; is judged against that retailer&apos;s own prices, so it protects you from the worst of it. It doesn&apos;t find you the cheapest
        plan in the market.
      </p>

      <h2>Pay-on-time discounts</h2>
      <p>
        These have been capped on contracts signed since 1 July 2020, and from 1 July 2026 they must be reasonable on older contracts too. If a discount is
        unreasonable, the retailer has to give it to you whether you pay on time or not. If your bill still shows a large discount that you lose for paying a
        day late, ask your retailer about it.
      </p>

      <h2>What to do</h2>
      <ul>
        <li>Find your contract end date. It&apos;s on your welcome pack, in your retailer&apos;s app, or you can ring and ask.</li>
        <li>Put a reminder in your calendar a month before it.</li>
        <li>Read the &ldquo;best offer&rdquo; message on your bill, then compare with other retailers too. <Link href="/guides/how-to-read-your-electricity-bill">How to read your bill</Link></li>
        <li>What staying put costs an average home right now is on <Link href="/loyalty-tax">the loyalty tax page</Link>.</li>
      </ul>
    </GuideShell>
  );
}
