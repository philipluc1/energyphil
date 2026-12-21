import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import Icon from "../components/Icon";
import styles from "../components/Comparator.module.css";
import home from "../home.module.css";
import b from "../business/business.module.css";
import p from "./partners.module.css";
import { ABOUT } from "@/lib/about";
import { SITE_NAME } from "@/lib/site";
import { TRIAL_DAYS, plusValue } from "@/lib/pricingPlans";

export const metadata = pageMeta({
  title: "Partner with Utilo",
  description: "Give your clients a free power and gas bill check under your own link. Independent, private, and nothing new for you to send.",
  path: "/partners",
});

// 20 Dec 2026: one page a partner can read in a minute. It is for the partner (an installer, broker,
// agent or bookkeeper), not for their clients: clients use the partner's own link, utilo.com.au/p/<code>,
// which lands on the home page with a welcome line. No prices for partner seats here: those are agreed
// with each partner. A partner goes live when they are added to lib/partners.ts.
export default function PartnersPage() {
  const ask = `mailto:${ABOUT.contactEmail}?subject=${encodeURIComponent(`${SITE_NAME} partner link`)}`;
  return (
    <>
      <SiteHeader active="other" />
      <div className={styles.wrap}>
        <section className={home.pageHead}>
          <span className={b.live}><Icon name="gift" size={14} /> For partners · Victoria</span>
          <h1>Lower power bills for your clients, with your name on it.</h1>
          <p className={styles.lede}>
            {SITE_NAME} reads a power or gas bill from a photo and prices it against Victoria&apos;s published plans. Your clients get the check
            free, under your own link, and you get a reason to stay in touch.
          </p>
          <div className={b.ctas}>
            <a href={ask} className={styles.heroCta}>Ask for your partner link →</a>
            <Link href="/check" className={b.ghost}>Try the free check yourself</Link>
          </div>
        </section>

        <section className={p.show} aria-labelledby="partners-how">
          <div className={p.phone}>
            <video className={p.video} controls playsInline preload="none" poster="/video/utilo-demo-30s.jpg" aria-label={`${SITE_NAME} in 30 seconds: a bill is photographed, plans are sorted and the saving is shown`}>
              <source src="/video/utilo-demo-30s.mp4" type="video/mp4" />
            </video>
          </div>
          <div>
            <h2 id="partners-how" className={p.h2}>How it works</h2>
            <ol className={p.steps}>
              <li><b>You get your own link.</b> Tell us your business name and we set up a link like utilo.com.au/p/your-name.</li>
              <li><b>You share it where you already write to clients.</b> The email after a job, a settlement or a quarterly catch-up. A QR code works for print.</li>
              <li><b>Your client snaps a bill.</b> They arrive to a welcome with your name on it and see what Victoria&apos;s published plans would cost them, in dollars.</li>
              <li><b>We tell you how it&apos;s going.</b> How many of your clients checked a bill through your link, never their personal details.</li>
            </ol>
          </div>
        </section>

        <ul className={b.points}>
          <li>
            <span className={b.icon}><Icon name="scale" size={18} /></span>
            <span><b>Independent</b> {SITE_NAME} takes $0 from retailers, so the answer is never steered. Its only income is {SITE_NAME} Plus.</span>
          </li>
          <li>
            <span className={b.icon}><Icon name="lock" size={18} /></span>
            <span><b>Private</b> We don&apos;t keep bill photos, only the numbers read from them, and nothing is shared with retailers.</span>
          </li>
          <li>
            <span className={b.icon}><Icon name="mail" size={18} /></span>
            <span><b>Nothing new to send</b> One link in an email you already send. No forms, no calls to your clients, no selling.</span>
          </li>
          <li>
            <span className={b.icon}><Icon name="refresh" size={18} /></span>
            <span><b>A reason to get back in touch</b> When a saving is found for one of your clients, it arrived through you.</span>
          </li>
        </ul>

        <section aria-labelledby="partners-who">
          <h2 id="partners-who" className={p.h2}>Who it suits</h2>
          <ul className={p.who}>
            <li><b>Solar, battery and EV charger installers, and electricians.</b> A client&apos;s usage has just changed, so their old plan is probably wrong.</li>
            <li><b>Real estate agents and property managers.</b> Buyers at settlement, landlords and past clients, three months in when the first bill lands.</li>
            <li><b>Mortgage brokers and conveyancers.</b> Clients are already going through every household cost.</li>
            <li><b>Bookkeepers and BAS agents.</b> You see every power bill a small business gets.</li>
          </ul>
        </section>

        <p className={b.note}>
          <b>What your clients pay.</b> The check is free. {SITE_NAME} Plus, which keeps checking every morning, is {plusValue().yearLine}
          {TRIAL_DAYS > 0 ? `, with the first ${TRIAL_DAYS} days free` : ""}. Want to give your clients a year of Plus as a gift?{" "}
          <a href={ask} className={p.link}>Ask us about partner seats</a>.
        </p>

        <p className={b.home}>
          Questions? Email <a href={`mailto:${ABOUT.contactEmail}`}>{ABOUT.contactEmail}</a>. {ABOUT.location ? `${SITE_NAME} is based in ${ABOUT.location}.` : ""}
        </p>
      </div>
      <SiteFooter />
    </>
  );
}
