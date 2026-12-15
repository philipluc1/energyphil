import Link from "next/link";
import { FOUNDING_OFFER, PLANS_ON_SALE, TRIAL_DAYS, fmtPrice, joinLabel, plusValue, regularFromLine, regularPrice, trialLine, type PlanId } from "@/lib/pricingPlans";
import styles from "./plancards.module.css";

/**
 * Utilo Plus: one price, yearly (12 Nov 2026, Phil: monthly and the sale
 * bubble removed). The regular price struck through while the founding price
 * runs, with the date it applies from in the small print. Pass `onChoose` to start checkout, or `href` to link the buttons.
 */
export default function PlanCards({
  onChoose,
  loadingPlan = null,
  href,
  cta = "Get started",
  dark = false,
  business = false,
}: {
  /** Dec 2026: a small business (business electricity; gas isn't covered for business yet). */
  business?: boolean;
  onChoose?: (id: PlanId) => void;
  loadingPlan?: PlanId | null;
  href?: string;
  cta?: string;
  dark?: boolean;
}) {
  const v = plusValue();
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
          <div className={styles.name}>{FOUNDING_OFFER ? "Founding price" : "One price"}</div>
          <div className={styles.priceRow}>
            {regularPrice("annual") ? <span className={styles.anchor}>{fmtPrice(regularPrice("annual")!)}</span> : null}
            <span className={styles.price}>{fmtPrice(annual.priceCents)}</span>
            <span className={styles.per}>/ year</span>
          </div>
          <div className={styles.week}>That&apos;s <b>{v.perWeek} a week</b>, {business ? "for your business electricity." : "for your power and gas."}</div>
          <div className={styles.small}>{FOUNDING_OFFER ? "Locked in while you stay · cancel any time" : "One payment a year · cancel any time"}</div>
          {regularFromLine() && <div className={styles.fine}>{regularFromLine()}</div>}
          {trialLine() && <div className={styles.trialFine}>{trialLine()}</div>}
          {action(annual.id, joinLabel(cta), styles.btnFeatured)}
        </div>
      )}
    </div>
  );
}
