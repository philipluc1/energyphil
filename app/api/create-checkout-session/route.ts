import { NextRequest, NextResponse } from "next/server";
import { cleanBillCheck } from "@/lib/billCheck";
import { stripe } from "@/lib/stripeClient";
import { BUSINESS_PLUS_NAME, PLUS_NAME, TRIAL_DAYS, findPlan, fmtPrice, listPriceFor } from "@/lib/pricingPlans";
import { SRC_COOKIE, parseSource, sourceValue } from "@/lib/attribution";
import { ensureFriendCoupon, referrerFor } from "@/lib/referrals";
import { checkoutGuard } from "@/lib/membershipGuard";
import { canonicalEmail } from "@/lib/emailIdentity";

export const maxDuration = 30;

interface CheckoutBody {
  planId?: string;
  email?: string;
  profile?: Record<string, unknown>;
  /** Where "back" from Stripe goes: the results page by default, or the pricing page when they paid from there. */
  cancelPath?: string;
}
const CANCEL_PATHS = new Set(["/check#pricing", "/pricing", "/", "/account"]);

export async function POST(req: NextRequest) {
  if (!stripe) {
    return NextResponse.json(
      { ok: false, message: "Payments aren't switched on yet — please check back soon." },
      { status: 200 },
    );
  }

  let body: CheckoutBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Bad request." }, { status: 400 });
  }

  const plan = findPlan(body.planId ?? "");
  if (!plan || !plan.onSale) {
    return NextResponse.json({ ok: false, message: "Unknown plan." }, { status: 400 });
  }

  // Email is optional (1 Nov 2026): with none, Stripe's checkout page asks for
  // it, and the webhook takes it from there. A second payment from an existing
  // member is then caught after payment and refunded (lib/membershipGuard.ts).
  const typed = typeof body.email === "string" ? body.email.trim() : "";
  const email = typed && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed) ? typed : "";
  if (typed && !email) {
    return NextResponse.json({ ok: false, message: "Please check your email address." }, { status: 400 });
  }

  // One membership per email: an existing member is sent to log in instead,
  // and a past member's Stripe customer is reused.
  const guard = email ? await checkoutGuard(email) : { active: false, everMember: false, customerId: null as string | null };
  if (guard.active) {
    return NextResponse.json(
      { ok: false, alreadyMember: true, message: "That email already has Utilo Plus. Log in to your dashboard to see it, change plan or cancel." },
      { status: 409 },
    );
  }

  const profile = body.profile ?? {};
  // 21 Dec 2026: a small business pays the business price ($99 a year); a home pays the home price.
  const segment = profile.segment === "business" ? ("business" as const) : ("home" as const);
  const unitAmount = listPriceFor(plan.id, segment);
  // Stripe metadata values must be strings. This is the comparison the
  // customer subscribed from — stored so the (future) monitoring job knows
  // what to re-check and what to compare against.
  const metadata: Record<string, string> = {
    planId: plan.id,
    distributor: String(profile.distributor ?? ""),
    billingDays: String(profile.billingDays ?? ""),
    usageMode: String(profile.usageMode ?? ""),
    peak: String(profile.peak ?? ""),
    shoulder: String(profile.shoulder ?? ""),
    offpeak: String(profile.offpeak ?? ""),
    anytime: String(profile.anytime ?? ""),
    cl: String(profile.cl ?? ""),
    baselineTotal: String(profile.baselineTotal ?? ""),
    baselineRetailer: String(profile.baselineRetailer ?? "").slice(0, 200),
    baselinePlanName: String(profile.baselinePlanName ?? "").slice(0, 200),
    referenceTotal: String(profile.referenceTotal ?? ""),
    customerName: String(profile.customerName ?? "").slice(0, 120),
    address: String(profile.address ?? "").slice(0, 200),
    suburb: String(profile.suburb ?? "").slice(0, 80),
    postcode: String(profile.postcode ?? "").slice(0, 4),
    hasSolar: profile.hasSolar ? "true" : "false",
    currentRetailer: String(profile.currentRetailer ?? "").slice(0, 80),
    solarExportKwh: String(profile.solarExportKwh ?? ""),
    demandKw: String(profile.demandKw ?? ""),
    // Compact JSON of the household profile (people, heating, EV, ...). Stripe
    // allows 500 chars per metadata value; the profile is well under that.
    homeProfile: profile.homeProfile ? JSON.stringify(profile.homeProfile).slice(0, 480) : "",
    // Current plan pricing and deal end dates (for "your discount ends" alerts).
    currentRates: profile.currentRates ? JSON.stringify(profile.currentRates).slice(0, 480) : "",
    billCheck: (() => { const c = cleanBillCheck(profile.billCheck); const j = c ? JSON.stringify(c) : ""; return j.length <= 490 ? j : ""; })(),
    priceType: profile.priceType === "fixed" || profile.priceType === "variable" ? profile.priceType : "",
    priceFixedUntil: /^\d{4}-\d{2}-\d{2}$/.test(String(profile.priceFixedUntil ?? "")) ? String(profile.priceFixedUntil) : "",
    discountEndsAt: /^\d{4}-\d{2}-\d{2}$/.test(String(profile.discountEndsAt ?? "")) ? String(profile.discountEndsAt) : "",
    currentPlanName: String(profile.currentPlanName ?? "").slice(0, 120),
    // The meter number off their bill, so the dashboard doesn't ask for it again.
    nmi: /^[0-9A-Z]{10,11}$/.test(String(profile.nmi ?? "")) ? String(profile.nmi) : "",
    // The bill read in the check ends here: it becomes the first bar in their bill tracker.
    periodEnd: /^\d{4}-\d{2}-\d{2}$/.test(String(profile.periodEnd ?? "")) ? String(profile.periodEnd) : "",
    // Dec 2026: "business" for a small business (priced on business plans).
    segment,
  };

  // Where they came from (partner, a member's referral, an ad), from the
  // first-party cookie set by /p/<code>, /r/<CODE> or a campaign link.
  const sourceRaw = sourceValue(req.cookies.get(SRC_COOKIE)?.value);
  if (sourceRaw) metadata.source = sourceRaw;
  // A friend's referral: money off the first payment, unless it's their own link.
  let discounts: { coupon: string }[] | undefined;
  const src = parseSource(sourceRaw);
  if (src?.kind === "referral") {
    const ref = await referrerFor(src.code);
    // New members only, and not your own link (however the address is written).
    if (ref && !guard.everMember && (!email || canonicalEmail(ref.email) !== canonicalEmail(email))) {
      const coupon = await ensureFriendCoupon();
      if (coupon) {
        discounts = [{ coupon }];
        metadata.referredBy = src.code;
      }
    }
  }

  // 15 Dec 2026: the first 30 days free for new members (card now, first charge after the trial).
  // Not for past members, and not with a friend's $7-off link (that discount applies straight away).
  const trial = TRIAL_DAYS > 0 && plan.mode === "subscription" && !guard.everMember && !discounts;
  if (trial) metadata.trial = String(TRIAL_DAYS);
  metadata.priceCents = String(unitAmount);
  const trialEnds = new Date(Date.now() + TRIAL_DAYS * 86400000).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "Australia/Melbourne" });

  const origin = req.nextUrl.origin;

  try {
    const session = await stripe.checkout.sessions.create({
      mode: plan.mode,
      ...(guard.customerId ? { customer: guard.customerId } : email ? { customer_email: email } : {}),
      // Stripe's "Managed Payments" (merchant-of-record) feature is on by
      // default for newer accounts and requires every product to carry a
      // tax code, which this app doesn't set up. Turning it off restores
      // the standard Checkout behaviour this app was built against.
      managed_payments: { enabled: false },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: plan.currency,
            // Homes: New Year special until 1 Feb 2027, then the regular price (checked now, per checkout).
            // Business: the business price.
            unit_amount: unitAmount,
            product_data: {
              name: `${segment === "business" ? BUSINESS_PLUS_NAME : PLUS_NAME} — ${plan.name}`,
              description:
                segment === "business"
                  ? "Victoria's small business electricity plans re-checked against your own business bill every morning, a warning before your fixed price or discount ends, and an email when switching saves $50 or more a year. Cancel any time."
                  : "Your power and gas plans re-checked against your own bill every morning, a warning before your discount ends, and an email when switching saves $50 or more a year. Cancel any time.",
            },
            ...(plan.mode === "subscription"
              ? { recurring: { interval: plan.interval!, interval_count: plan.intervalCount! } }
              : {}),
          },
        },
      ],
      metadata,
      ...(discounts ? { discounts } : {}),
      ...(trial ? { subscription_data: { trial_period_days: TRIAL_DAYS, metadata }, payment_method_collection: "always" as const } : {}),
      // 6 Nov 2026: say plainly, beside the pay button, that it renews and how to stop it.
      ...(plan.mode === "subscription"
        ? {
            custom_text: {
              submit: {
                message: trial
                  ? `Free until ${trialEnds}: nothing is charged today. Then ${fmtPrice(unitAmount)} a year, renewing every year until you cancel. Cancel before ${trialEnds} and you pay nothing. Cancel any time from your Utilo dashboard.`
                  : `Renews automatically every ${plan.intervalCount === 12 ? "year" : plan.intervalCount === 1 ? "month" : `${plan.intervalCount} months`} until you cancel. Cancel any time from your Utilo dashboard.`,
              },
            },
          }
        : {}),
      // Goes via /api/welcome-link, which signs the new member in and lands them on /welcome.
      success_url: `${origin}/api/welcome-link?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}${CANCEL_PATHS.has(body.cancelPath ?? "") ? body.cancelPath : "/check#pricing"}`,
    });

    if (!session.url) {
      return NextResponse.json({ ok: false, message: "Couldn't start checkout — please try again." }, { status: 502 });
    }

    return NextResponse.json({ ok: true, url: session.url });
  } catch (err) {
    console.error("Stripe checkout session error", err);
    return NextResponse.json(
      { ok: false, message: "Couldn't start checkout — please try again shortly." },
      { status: 502 },
    );
  }
}
