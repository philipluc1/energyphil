import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import SiteHeader from "../components/SiteHeader";
import NotifyMe from "../components/NotifyMe";
import Icon from "../components/Icon";
import styles from "../components/Comparator.module.css";
import home from "../home.module.css";
import b from "./business.module.css";
import SiteFooter from "../components/SiteFooter";
import { BUSINESS_PLANS, BUSINESS_RETAILER_COUNT } from "@/lib/businessPlans";
import { BUSINESS_AVG_KWH, BUSINESS_PEAK_SHARE, SMALL_BUSINESS_MAX_KWH } from "@/lib/segment";
import { perWeekWords } from "@/lib/pricingPlans";

export const metadata = pageMeta({
  title: "Utilo for business",
  description: "Snap your Victorian business electricity bill and see what the small business plans would cost you. Free to check, then checked every morning with Utilo Plus.",
  path: "/business",
});

// Dec 2026 (Phil): business electricity is live. Business gas still has a waitlist.
export default function BusinessPage() {
  const planCount = BUSINESS_PLANS.length;
  const peakPct = Math.round(BUSINESS_PEAK_SHARE * 100);
  return (
    <>
      <SiteHeader active="business" />
      <div className={styles.wrap}>
        <section className={home.pageHead}>
          <span className={b.live}><Icon name="store" size={14} /> Small business · Victoria</span>
          <h1>Business power, checked every day.</h1>
          <p className={styles.lede}>
            Shops, offices, cafés and small sites: snap your business electricity bill and see what Victoria&apos;s small business plans would cost
            you, in dollars. Free to check. Utilo Plus keeps checking every morning, for {perWeekWords()}, the same price as homes.
          </p>
          <div className={b.ctas}>
            <Link href="/check?for=business" className={styles.heroCta}>Snap my business bill →</Link>
            <Link href="/check?start=questions&for=business" className={b.ghost}>No bill handy? Start with your usage</Link>
          </div>
        </section>

        <ul className={b.points}>
          <li>
            <span className={b.icon}><Icon name="camera" size={18} /></span>
            <span><b>Your bill, read for you</b> Usage, rates and charges straight off your business bill, photo or PDF.</span>
          </li>
          <li>
            <span className={b.icon}><Icon name="search" size={18} /></span>
            <span>
              <b>Victoria&apos;s small business plans</b>
              {planCount > 0
                ? ` ${planCount.toLocaleString("en-AU")} published business plans from ${BUSINESS_RETAILER_COUNT} retailers, priced on your usage, GST included.`
                : " The published small business plans, priced on your usage, GST included."}
            </span>
          </li>
          <li>
            <span className={b.icon}><Icon name="bell" size={18} /></span>
            <span><b>A warning before deals end</b> Business rates often jump when a fixed price or discount runs out. Members hear a month before.</span>
          </li>
        </ul>

        <p className={b.note}>
          <b>No bill?</b> We price a typical small business, {BUSINESS_AVG_KWH.toLocaleString("en-AU")} kWh a year with {peakPct}% in peak hours, or the yearly
          usage you enter. <b>Who it&apos;s for:</b> businesses using under {SMALL_BUSINESS_MAX_KWH.toLocaleString("en-AU")} kWh a year, Victoria&apos;s small
          customer limit. Bigger sites usually get quotes straight from retailers.
        </p>

        <section className={b.card} aria-labelledby="biz-gas">
          <h2 id="biz-gas">Business gas is next</h2>
          <p>We check business electricity now. One email when business gas is ready. Nothing else.</p>
          <NotifyMe label="Business gas" />
        </section>

        <p className={b.home}>
          Checking your home instead? <Link href="/check">Run the free home check →</Link>
        </p>
      </div>
      <SiteFooter />
    </>
  );
}
