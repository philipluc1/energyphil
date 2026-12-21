import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { REFERRAL_CREDIT_CENTS, REFERRAL_FRIEND_CENTS, referralDollars } from "@/lib/referralOffer";
import { Fill, MailLink } from "../components/Fill";
import { ABOUT } from "@/lib/about";
import SiteHeader from "../components/SiteHeader";
import styles from "../components/StaticPage.module.css";
import { PRICE_CHANGE_CLAUSE } from "@/lib/dataPolicy";
import { BUSINESS_ANNUAL_CENTS, BUSINESS_PLUS_NAME, fmtPrice } from "@/lib/pricingPlans";
import SiteFooter from "../components/SiteFooter";

export const metadata = pageMeta({ title: "Terms of Service", description: "The terms for using Utilo's free check and membership.", path: "/terms" });

const LAST_UPDATED = "21 December 2026";

// Plain-English terms. Draft for review by a lawyer before launch.
export default function TermsPage() {
  return (
    <>
      <SiteHeader active="other" />
      <div className={styles.wrap}>
        <section className={styles.hero}>
          <span className={styles.eyebrow}>Policy</span>
          <h1>Terms of Service</h1>
          <div className={styles.updated}>Last updated {LAST_UPDATED}</div>
          <p className={styles.lede}>
            These terms cover your use of Utilo, both the free check and the paid membership. By using the site you agree to them.
            They&apos;re written to be read, not skimmed, so they&apos;re short.
          </p>
        </section>

        <div className={styles.calloutGood}>
          <strong>The short version:</strong> our results are estimates from retailers&apos; published prices. We help you choose; the
          retailer sells you the energy. Confirm the price with them before you switch.
        </div>

        <section className={styles.section}>
          <h2>1. What Utilo is</h2>
          <p>
            Utilo is an independent comparison and monitoring service for Victorian residential electricity and gas, and for Victorian small
            business electricity (businesses using under 40,000 kWh a year), with other states to follow. Homes join Utilo Plus (electricity and gas).
            Businesses join {BUSINESS_PLUS_NAME} (business electricity only for now), which has its own price, shown before you pay. Business prices include GST; a business registered for GST may be able to claim it back. We are not an energy
            retailer, we don&apos;t sell energy, and we are not affiliated with the Victorian Government, Victorian Energy Compare, the
            Essential Services Commission or any retailer. Utilo is operated by <Fill value={ABOUT.businessName} label="business name" /> (ABN <Fill value={ABOUT.abn} label="ABN" />).
          </p>
        </section>

        <section className={styles.section}>
          <h2>2. Results are estimates</h2>
          <p>
            We price plans from each retailer&apos;s published rates on the date shown with every result, using the usage you give
            us or an estimate from your answers about your home (for a business without a bill, a typical small business: 20,000 kWh a
            year, 70% in peak hours, or the yearly usage you enter). Results include each plan&apos;s discounts, assuming you pay on time (and by
            direct debit where that is the condition), and exclude sign-up credits, other conditional discounts, fees, concessions and
            rebates, which we list with each plan as the retailer publishes them. Offers that need a membership or that only some customers can get are listed but not picked as the best
            plan. Results cover only the plans we can see. They are a guide to help you decide, not a quote or
            financial advice. Always confirm the price and conditions with the retailer before switching.
          </p>
        </section>

        <section className={styles.section}>
          <h2>3. Prices and offers change</h2>
          <p>
            {PRICE_CHANGE_CLAUSE} A cheaper plan appearing after you switch is not a fault in the service and is not grounds for a
            refund.
          </p>
        </section>

        <section className={styles.section}>
          <h2>4. Switching is between you and the retailer</h2>
          <p>
            When you switch, you enter a contract with that retailer, on their terms. We don&apos;t take part in that contract,
            we don&apos;t receive commissions from retailers, and we aren&apos;t responsible for a retailer&apos;s prices, service or
            conduct. Victorian law gives you a cooling-off period after agreeing to a new energy contract; the retailer will tell
            you how long.
          </p>
        </section>

        <section className={styles.section}>
          <h2>5. Membership</h2>
          <p>
            Membership is billed through Stripe at the price shown when you join. New memberships are yearly and
            renew automatically each year until you cancel (older monthly, quarterly and half-yearly memberships renew the same way), which you can do at any time from My Dashboard. We email yearly members a reminder about two
            weeks before each renewal, with the date and the price. Free trial: new members (not people who have been members before, and not
            friends joining with a member&apos;s $7-off referral link, who get that discount instead) get the first 30 days free. We take your card
            details when you join but charge nothing until the trial ends; we email you a reminder about a week before it does, with the date and
            the price. Cancel before the trial ends and you pay nothing. If you don&apos;t cancel, your first yearly payment is taken on the day
            the trial ends, and the yearly membership runs from then. Founding price: members who join before 1 February 2027 pay $45 a year (members already on the monthly plan keep it); from 1 February 2027 the price for new members is $55 a year. Anyone who joined at $39 a year keeps that price on the same terms. The founding price is for home memberships: {BUSINESS_PLUS_NAME} is {fmtPrice(BUSINESS_ANNUAL_CENTS)} a year, and a business that joined at an earlier price keeps that price on the same terms. Members who joined on the special keep the price they joined on for as long as their membership
            continues without a break; if it ends and they re-join later, the price at that time applies. The once-off membership is a
            single payment and never renews. Cancelling stops future charges; you keep access to
            the end of the period you&apos;ve paid for. There&apos;s one membership per email address: if you&apos;re charged twice for
            the same email by mistake, we cancel the second membership and refund it in full. Refund rules are in the{" "}
            <Link href="/cancellation-policy">Cancellation Policy</Link>. Free bill photo reads are limited: the first is free, then one electricity and one gas read every 3 months with your email; members get a fair number a day.
          </p>
        </section>

        <section className={styles.section} id="referrals">
          <h2>5a. Referrals</h2>
          <p>
            Members can share a personal referral link. Someone who hasn&apos;t been a Utilo member before and joins through it gets{" "}
            {referralDollars(REFERRAL_FRIEND_CENTS)} off their first payment. Once their payment has gone through, the member who shared the link gets {referralDollars(REFERRAL_CREDIT_CENTS)} credited to
            their account, which comes off their next membership payment. Credits have no cash value and can&apos;t be transferred. Your own link
            doesn&apos;t work for you. We may change or end the offer for future referrals at any time, and we may withhold credits where the offer
            is misused.
          </p>
        </section>

        <section className={styles.section}>
          <h2>6. Your information</h2>
          <p>
            We collect only what&apos;s needed to work out your result and run your membership. Bill photos and PDFs are sent to
            an AI service to read the numbers and are not kept afterwards. How we handle your data is in the{" "}
            <Link href="/privacy">Privacy Policy</Link>. You&apos;re responsible for the accuracy of what you enter.
          </p>
        </section>

        <section className={styles.section}>
          <h2>7. Fair use</h2>
          <p>
            Don&apos;t use Utilo to scrape data, resell results, or interfere with the service. We may limit or suspend access that
            breaks these terms.
          </p>
        </section>

        <section className={styles.section}>
          <h2>8. Liability</h2>
          <p>
            Nothing in these terms excludes rights you have under the Australian Consumer Law. To the extent the law allows, we
            aren&apos;t liable for loss arising from reliance on an estimate, from a retailer&apos;s conduct, or from a price change
            after you switch. Our liability for the paid service is limited to the fees you paid in the previous 12 months.
          </p>
        </section>

        <section className={styles.section}>
          <h2>9. Changes and contact</h2>
          <p>
            We may update these terms; the date at the top tells you when. Questions go to{" "}
            <MailLink email={ABOUT.contactEmail} label="contact email" />. These terms are governed by the laws of Victoria,
            Australia.
          </p>
        </section>

        <div className={styles.policyNav}>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/cancellation-policy">Cancellation Policy</Link>
          <Link href="/">Home</Link>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
