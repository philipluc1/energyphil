import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { findGuide } from "@/lib/guides";
import { VDO } from "@/lib/plans";
import GuideShell, { type Source } from "../GuideShell";
import g from "../guides.module.css";

const guide = findGuide("how-to-read-your-electricity-bill");
export const metadata = pageMeta({ title: guide.title, description: guide.answer, path: `/guides/${guide.slug}` });

const SOURCES: Source[] = [
  { name: "Victorian Government: read your energy bill", url: "https://www.energy.vic.gov.au/households/help-paying-your-energy-bills/read-your-energy-bill" },
  { name: "Essential Services Commission: changes to Victoria's energy rules", url: "https://www.esc.vic.gov.au/changes-victorias-energy-rules" },
  { name: "Essential Services Commission: the Best Offer Guideline", url: "https://www.esc.vic.gov.au/media-centre/regulator-releases-best-offer-guideline-promote-energy-retailers-compliance-rules" },
];

// A worked example on the default offer's own rates (GST included), so it stays right when they change.
const EX = { network: "Powercor" as const, days: 91, kwh: 1000 };
const money = (n: number) => "$" + n.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function ReadYourBillGuide() {
  const v = VDO[EX.network];
  const supply = v.supply * EX.days;
  const usage = v.usage * EX.kwh;
  return (
    <GuideShell guide={guide} sources={SOURCES}>
      <h2>The two charges that make the total</h2>
      <p>
        <b>Supply charge.</b> A fixed amount for every day you&apos;re connected, whether you use any power or not. It&apos;s shown in cents or dollars a day,
        multiplied by the days in the bill.
      </p>
      <p>
        <b>Usage charge.</b> What you pay for each kilowatt hour (kWh) you used, shown in cents per kWh.
      </p>
      <p className={g.example}>
        <b>An example.</b> On the Victorian Default Offer for the {EX.network} network, a {EX.days}-day bill for {EX.kwh.toLocaleString("en-AU")} kWh is{" "}
        {EX.days} days × {(v.supply * 100).toFixed(1)}c = <b>{money(supply)}</b> supply, plus {EX.kwh.toLocaleString("en-AU")} kWh × {(v.usage * 100).toFixed(1)}c ={" "}
        <b>{money(usage)}</b> usage: <b>{money(supply + usage)}</b> in all. Prices on Victorian bills and offers include GST.
      </p>

      <h2>Which kind of tariff you&apos;re on</h2>
      <ul>
        <li><b>Single rate</b> (also &ldquo;flat&rdquo; or &ldquo;anytime&rdquo;): one price per kWh all day.</li>
        <li><b>Time of use:</b> a dearer peak rate and a cheaper off-peak rate, sometimes a shoulder rate in between. The bill lists the kWh used in each.</li>
        <li><b>Controlled load:</b> a separate, cheaper rate for a hot water system or heating on its own circuit. It appears as its own line.</li>
        <li><b>Demand:</b> an extra charge based on your highest use in a short window, in kW, not kWh. If your bill has one, it matters a lot when you compare plans.</li>
      </ul>

      <h2>What takes money off</h2>
      <ul>
        <li><b>Discounts:</b> for example for paying on time or by direct debit. Check whether the total shown assumes you get them.</li>
        <li><b>Concessions:</b> if you hold a concession card, the concession should appear as its own line. If it doesn&apos;t, ring your retailer.</li>
        <li><b>Solar credits:</b> what you&apos;re paid for power you export, shown as a feed-in credit.</li>
      </ul>

      <h2>Five numbers worth finding</h2>
      <ul>
        <li><b>The days in the bill.</b> A 95-day bill will always look bigger than an 88-day one.</li>
        <li><b>Total kWh,</b> and your average use a day. This is what a comparison needs.</li>
        <li><b>Actual or estimated read.</b> An estimated bill is a guess that is corrected at the next actual read.</li>
        <li><b>Your NMI:</b> the 10 or 11 character code that identifies your meter. A new retailer asks for it when you switch.</li>
        <li><b>Your distributor:</b> the network that owns the poles and wires. It decides which plans you can get, and its number is the one to ring in a blackout. <Link href="/electricity">See the cheapest plans on each network</Link>.</li>
      </ul>

      <h2>The &ldquo;best offer&rdquo; message</h2>
      <p>
        Your retailer must tell you on your bill whether you&apos;re on its best offer: at least once every three months for electricity and every four months
        for gas. From 1 October 2026 it only tells you to switch when that would save you more than $50 a year.
      </p>
      <p>
        It compares you with that retailer&apos;s own plans only. It says nothing about what other retailers charge, which is usually where the bigger saving is.
      </p>

      <h2>If something looks wrong</h2>
      <p>
        Ring your retailer first. If that doesn&apos;t fix it, the Energy and Water Ombudsman Victoria handles complaints for free, and since 1 February 2026 its
        phone number has to be printed on your bill.
      </p>
    </GuideShell>
  );
}
