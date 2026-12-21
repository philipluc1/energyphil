import Link from "next/link";
import { FOUNDING_OFFER, PLANS_ON_SALE, TRIAL_DAYS, fmtPrice, joinLabel, regularFromLine, regularPrice, trialLine, yearlyPrice, type PlanId } from "@/lib/pricingPlans";
import styles from "./plancards.module.css";

/**
 * Utilo Plus: one price, yearly (12 Nov 2026, Phil: monthly and the sale
 * bubble removed). The regular price struck through while the founding price
 * runs, with the date it applies from in the small print. Pass `onChoose` to start checkout, or `href` to link the buttons.
 * 21 Dec 2026: a business sees the business price ($99 a year) with no sale
 * price beside it; a home sees the home price exactly as before.
 */
export default function PlanCards({
  onChoose,
  loadingPlan = null,
  href,
  cta = "Get started",
  dark = false,
  business = false,
}: {
  /** Dec 2026: a small business (business electricity; gas isn't covered for business yet). It pays the business price. */
  business?: boolean;
  onChoose?: (id: PlanId) => void;
  loadingPlan?: PlanId | null;
  href?: string;
  cta?: string;
  dark?: boolean;
}) {
  const v = yearlyPrice(business ? "business" : "home");
  // The New Year special is a home offer: a business has one price, with nothing struck through.
  const founding = FOUNDING_OFFER && !business;
  const regular = business ? null : regularPrice("annual");
  const regularFrom = business ? null : regularFromLine();
  const trial = trialLine("annual", business ? "business" : "home");
  const annual = PLANS_ON_SALE.find((p) => p.id === "annual");
  const action = (id: PlanId, label: string, cls: string) =>
    href ? (
      <Link href={href} className={cls}>{label}</Link>
    ) : (
      <button type="button" className={cls} onClick={() => onChoose?.(id)} disabled={loadingPlan !== null}>
        {loadingPlan === id ? "Opening payment…" : label}
      </button>
    );
  return (
    <div className={`${styles.stack} ${dark ? styles.dark : ""}`}>
      {annual && (
        <div className={`${styles.card} ${styles.featured} ${styles.hero}`}>
          {/* 15 Dec 2026: the first 30 days free. */}
          {TRIAL_DAYS > 0 && <div className={styles.trialPill}>First {TRIAL_DAYS} days free</div>}
          <div className={styles.name}>{business ? "For business" : founding ? "Founding price" : "One price"}</div>
          <div className={styles.priceRow}>
            {regular ? <span className={styles.anchor}>{fmtPrice(regular)}</span> : null}
            <span className={styles.price}>{v.annual}</span>
            <span className={styles.per}>/ year</span>
          </div>
          <div className={styles.week}>That&apos;s <b>{v.perWeek} a week</b>, {business ? "for your business electricity." : "for your power and gas."}</div>
          <div className={styles.small}>{founding ? "Locked in while you stay · cancel any time" : "One payment a year · cancel any time"}</div>
          {regularFrom && <div className={styles.fine}>{regularFrom}</div>}
          {trial && <div className={styles.trialFine}>{trial}</div>}
          {action(annual.id, joinLabel(cta), styles.btnFeatured)}
        </div>
      )}
    </div>
  );
}
