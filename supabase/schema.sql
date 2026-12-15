-- Utilo — lead capture schema
-- Paste this whole file into Supabase Dashboard > SQL Editor > New query > Run.
-- Safe to run once on a fresh project.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null,
  distributor text not null,
  billing_days integer not null,
  usage_mode text not null,              -- 'simple' | 'detailed'
  peak_kwh numeric,
  shoulder_kwh numeric,
  offpeak_kwh numeric,
  anytime_kwh numeric,
  controlled_load_kwh numeric,
  current_bill numeric,                  -- null if the customer left it blank (used VDO benchmark instead)
  best_retailer text,
  best_plan_name text,
  best_total numeric,
  estimated_saving numeric,
  estimated_saving_pct numeric
);

-- Row Level Security: leads are written only by the server (/api/lead, using
-- the secret key), which validates the email and works out the result itself.
-- The public site can't read, write or delete leads directly. Only you,
-- signed in to the Supabase dashboard, can browse the table.
alter table public.leads enable row level security;
drop policy if exists "anon can submit a lead" on public.leads;
drop policy if exists "public can submit a lead" on public.leads;
revoke insert on public.leads from anon, authenticated;
grant usage on schema public to anon, authenticated;

-- Paying subscribers (monthly / quarterly / half-yearly / once-off). Written
-- only by the server — the Stripe webhook, using the secret key, which
-- bypasses Row Level Security entirely. RLS is enabled with NO policies for
-- anon/authenticated, so this table is locked down from the public site by
-- default (the public site never reads or writes it directly); the private
-- /dashboard reads it the same way it reads leads.
create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null,
  plan text not null,                    -- 'monthly' | 'quarterly' | 'half_yearly' | 'once_off'
  status text not null default 'active', -- 'active' | 'canceled' | 'past_due'
  amount_cents integer not null,
  currency text not null default 'aud',
  stripe_customer_id text,
  stripe_subscription_id text,           -- null for once_off
  stripe_checkout_session_id text,
  current_period_end timestamptz,        -- null for once_off (no renewal)
  -- The comparison they subscribed from, so the monitoring job (future work)
  -- knows what to re-check and compare against.
  distributor text,
  billing_days integer,
  usage_mode text,
  peak_kwh numeric,
  shoulder_kwh numeric,
  offpeak_kwh numeric,
  anytime_kwh numeric,
  controlled_load_kwh numeric,
  baseline_total numeric,
  baseline_retailer text,
  baseline_plan_name text
);

alter table public.subscribers enable row level security;
-- Intentionally no policies here — the public site has no reason to ever
-- select/insert/update this table directly, so every role stays denied by
-- default and only the secret-key server connection can touch it.

-- Price-watch columns — power the automatic recheck job (app/api/cron/recheck-prices)
-- that re-prices each saved profile and emails people when something cheaper shows
-- up. Safe to re-run: each line only adds a column if it isn't already there, so
-- running this whole file again after upgrading is fine.
alter table public.leads add column if not exists wants_price_alerts boolean not null default false;
alter table public.leads add column if not exists unsubscribed boolean not null default false;
alter table public.leads add column if not exists last_notified_total numeric;
alter table public.leads add column if not exists last_notified_retailer text;
alter table public.leads add column if not exists last_notified_plan_name text;
alter table public.leads add column if not exists last_notified_at timestamptz;

alter table public.subscribers add column if not exists unsubscribed boolean not null default false;
alter table public.subscribers add column if not exists last_notified_total numeric;
alter table public.subscribers add column if not exists last_notified_retailer text;
alter table public.subscribers add column if not exists last_notified_plan_name text;
alter table public.subscribers add column if not exists last_notified_at timestamptz;

-- Customer accounts ("what plan am I on?") — sign-in is passwordless (Supabase
-- Auth magic-link email), so there's no separate "sign up" step: entering an
-- email on /account creates the account the first time and signs it in every
-- time after. This policy is what lets a signed-in customer's browser read
-- their OWN row straight out of this table — matched by email, nothing else
-- is exposed, and anonymous (not-signed-in) requests still can't read any of
-- it, same as before.
grant select on public.subscribers to authenticated;
drop policy if exists "subscriber can view own record" on public.subscribers;
create policy "subscriber can view own record"
  on public.subscribers
  for select
  to authenticated
  using ((select auth.email()) = email);

-- The customer's REAL starting point for "how much have you saved" math —
-- what they were actually paying (their entered bill, or the VDO benchmark
-- if they left it blank) at the moment they subscribed. Kept separate from
-- baseline_total above, which is the price of the plan we recommended to
-- them and is only used by the recheck job to spot something EVEN cheaper
-- later — baseline_total was never a record of what they used to pay.
alter table public.subscribers add column if not exists reference_total numeric;

-- Savings history. One row per "this was the cheapest plan we had this
-- customer matched to, from this date until the next row starts" — written
-- once at signup, and again every time the daily recheck job finds something
-- cheaper (see app/api/cron/recheck-prices). Accumulated savings is then
-- just: for each row, (days it was the current match) × (its daily saving
-- rate vs reference_total), added up. This is an ESTIMATE shown to the
-- customer as such — it assumes they switched to and stayed on whatever we
-- last matched them to; we have no way to confirm they actually did.
create table if not exists public.savings_episodes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  subscriber_id uuid not null references public.subscribers(id) on delete cascade,
  email text not null,                  -- denormalized for a simple RLS match, same pattern as subscribers
  started_at timestamptz not null default now(),
  ended_at timestamptz,                 -- null = this is the current, still-running episode
  daily_rate numeric not null,          -- (reference_total - best_total) / billing_days, for this episode
  best_retailer text,
  best_plan_name text,
  best_total numeric
);

alter table public.savings_episodes enable row level security;
grant select on public.savings_episodes to authenticated;
drop policy if exists "subscriber can view own savings episodes" on public.savings_episodes;
create policy "subscriber can view own savings episodes"
  on public.savings_episodes
  for select
  to authenticated
  using ((select auth.email()) = email);
-- No insert/update/delete policy — same locked-down-by-default pattern as
-- subscribers; only the server's secret-key connection (checkout webhook,
-- recheck cron) ever writes these rows.

-- Customer identity + property details — name/address so the sign-up and the
-- bill-photo shortcut can pre-fill who this is for, and solar/postcode so the
-- comparison and the portal can reflect a solar household correctly. Entirely
-- optional on both tables: nothing here is required to get a free comparison,
-- only collected when the customer (or their bill) actually supplies it. Same
-- "add column if not exists" pattern as above — safe to re-run.
alter table public.leads add column if not exists customer_name text;
alter table public.leads add column if not exists address text;
alter table public.leads add column if not exists suburb text;
alter table public.leads add column if not exists postcode text;
alter table public.leads add column if not exists has_solar boolean not null default false;
alter table public.leads add column if not exists solar_export_kwh numeric;

alter table public.subscribers add column if not exists customer_name text;
alter table public.subscribers add column if not exists address text;
alter table public.subscribers add column if not exists suburb text;
alter table public.subscribers add column if not exists postcode text;
alter table public.subscribers add column if not exists has_solar boolean not null default false;
alter table public.subscribers add column if not exists solar_export_kwh numeric;
-- Max demand in kW off the bill, for the few homes on a demand tariff (Oct 2026).
alter table public.subscribers add column if not exists demand_kw numeric;
-- The gas retailer off the bill, for the gas dashboard (Oct 2026).
alter table public.subscribers add column if not exists gas_current_retailer text;
-- The gas rates off the bill, {supply: c/day, usage: c/MJ} (7 Nov 2026).
alter table public.subscribers add column if not exists gas_rates jsonb;
-- When the one-off "first check" email went, after a member's first bill (8 Nov 2026).
alter table public.subscribers add column if not exists first_check_emailed_at timestamptz;

-- Household profile (people, dwelling, heating, EV, solar size, ...) captured
-- on /check, so usage can be estimated for their shape rather than a general average.
alter table public.leads add column if not exists home_profile jsonb;
alter table public.subscribers add column if not exists home_profile jsonb;

-- One row per member per month per source: the saving found by that month's
-- check. 'auto' = the monthly recheck job re-pricing their saved profile,
-- 'manual' = they ran /check and saved it, 'bill' = saved after reading a bill.
-- The My Dashboard chart prefers these over the running estimate.
create table if not exists public.bill_checks (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null,
  month date not null,                  -- first day of the month checked
  source text not null,                 -- 'auto' | 'manual' | 'bill'
  billing_days integer not null,
  reference_total numeric not null,     -- what they pay now (or the VDO benchmark)
  best_total numeric not null,
  best_retailer text,
  best_plan_name text,
  saving numeric not null,              -- reference_total - best_total for billing_days
  unique (email, month, source)
);
alter table public.bill_checks enable row level security;
grant select on public.bill_checks to authenticated;
drop policy if exists "member can view own checks" on public.bill_checks;
create policy "member can view own checks"
  on public.bill_checks for select to authenticated
  using ((select auth.email()) = email);
-- Writes happen only on the server (secret key).

-- Bill photo/PDF reads, counted per member per day to cap AI cost.
create table if not exists public.bill_reads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null
);
alter table public.bill_reads enable row level security;
create index if not exists bill_reads_email_created on public.bill_reads (email, created_at desc);

-- 6 Oct 2026: members confirm when they actually switched, so the savings
-- tally only counts from a real switch date (never from the sign-up date).
alter table public.subscribers
  add column if not exists switched_at timestamptz,
  add column if not exists switched_to text;
-- The daily job's drip sequence for free leads (0 = nothing sent yet).
alter table public.leads
  add column if not exists drip_step integer not null default 0,
  add column if not exists drip_sent_at timestamptz;

-- 7 Oct 2026: personal details shown on the dashboard, read from the bill.
alter table public.subscribers
  add column if not exists nmi text,
  add column if not exists current_retailer text,
  add column if not exists current_plan_name text,
  add column if not exists tariff_type text;

-- 8 Oct 2026: gas. Stored per member alongside electricity; Victoria has no
-- default offer for gas, so the reference is the member's own gas bill.
alter table public.subscribers
  add column if not exists gas_zone text,
  add column if not exists gas_billing_days integer,
  add column if not exists gas_mj numeric,
  add column if not exists gas_reference_total numeric,
  add column if not exists gas_current_plan_name text,
  add column if not exists gas_best_retailer text,
  add column if not exists gas_best_plan_name text,
  add column if not exists gas_best_total numeric,
  add column if not exists gas_updated_at timestamptz;

-- 9 Oct 2026: interest from outside Victoria, for the NSW / SA / QLD rollout.
create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null,
  state text not null,               -- 'NSW' | 'SA' | 'QLD' | 'Other'
  postcode text
);
alter table public.waitlist enable row level security;
create index if not exists waitlist_email on public.waitlist (email);

-- Current plan pricing read off the member's latest bill (Oct 2026).
alter table subscribers add column if not exists current_rates jsonb;
alter table subscribers add column if not exists current_price_type text;
alter table subscribers add column if not exists current_price_fixed_until date;

-- One membership per Stripe checkout (stops a webhook/sync race creating two rows).
create unique index if not exists subscribers_checkout_session_unique
  on subscribers (stripe_checkout_session_id) where stripe_checkout_session_id is not null;

-- Deal-ending alerts (Oct 2026): when the member's discount / benefit period
-- ends, and which end date we've already warned them about.
alter table subscribers add column if not exists discount_ends_at date;
alter table subscribers add column if not exists deal_alert_sent_for date;

-- Bill checks (Oct 2026): what we noticed on the member's latest bill —
-- estimated read, overdue amount or payment plan, concession applied, and the
-- retailer's own "best offer" message. Shown on the dashboard.
alter table subscribers add column if not exists bill_check jsonb;

-- 18 Oct 2026: growth tracking, referrals and member settings.
-- Anonymous check counts (lib/track.ts → /api/event). No name, email or IP
-- address: just the step, a random per-tab id, the network and the source.
create table if not exists public.check_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  sid text not null,
  event text not null,                 -- 'check_started' | 'check_completed' | 'unlock_clicked' | 'checkout_started'
  source text,                         -- 'p:<partner>' | 'r:<CODE>' | 'u:<source>/<medium>/<campaign>' | null
  distributor text,
  usage_source text                    -- 'bill' | 'estimate' | 'average'
);
create unique index if not exists check_events_sid_event on public.check_events (sid, event);
create index if not exists check_events_created on public.check_events (created_at desc);
alter table public.check_events enable row level security;
-- No policies: only the server (secret key) writes and reads these.

-- Where people came from (partner link, a member's referral link or an ad).
alter table public.leads add column if not exists source text;
alter table public.subscribers add column if not exists source text;
-- Referrals: each membership's own code, who referred it, and whether the
-- referrer has been credited.
alter table public.subscribers add column if not exists referral_code text;
create unique index if not exists subscribers_referral_code on public.subscribers (referral_code) where referral_code is not null;
alter table public.subscribers add column if not exists referred_by text;
alter table public.subscribers add column if not exists referral_credited boolean not null default false;
-- The member's own alert minimum (A$ a year). Null = the default ($50).
alter table public.subscribers add column if not exists alert_min_saving numeric;
-- The monthly summary email (1st of the month). Off = the member only gets alerts worth money.
alter table public.subscribers add column if not exists monthly_summary boolean not null default true;

-- 31 Oct 2026: phone notifications (the home-screen app). One row per phone
-- or browser a member turned notifications on for. The endpoint and keys are
-- what the phone's push service gave us; they identify the device, not the
-- person, and stop working when notifications are turned off there.
create table if not exists public.push_subscriptions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  email text not null,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  last_sent_at timestamptz
);
create index if not exists push_subscriptions_email on public.push_subscriptions (lower(email));
alter table public.push_subscriptions enable row level security;
-- No policies: only the server (secret key) writes and reads these.

-- 1 Nov 2026: the bill tracker. Every bill a member uploads (or types in for
-- a month they missed), one row per fuel per billing period. The dashboard
-- spreads each bill over the months it covered and charts them.
create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null,
  fuel text not null default 'electricity' check (fuel in ('electricity', 'gas')),
  period_end date not null,
  billing_days integer not null check (billing_days between 1 and 366),
  kwh numeric,
  mj numeric,
  amount numeric,
  retailer text,
  source text not null default 'photo' check (source in ('photo', 'typed')),
  unique (email, fuel, period_end)
);
create index if not exists bills_email on public.bills (lower(email));
alter table public.bills enable row level security;
grant select on public.bills to authenticated;
drop policy if exists "member can view own bills" on public.bills;
create policy "member can view own bills"
  on public.bills for select to authenticated
  using ((select auth.email()) = email);
-- Writes happen only on the server (secret key): /api/bills and /api/apply-bill.

-- 1 Nov 2026: the free photo allowance. One free read per fuel on a device
-- with no email; with an email, one per fuel every 3 months. `device` is a
-- random ID made by the visitor's browser; `fuel` is set once a bill is read
-- ('retry' for page 2 or another go in the same sitting, which don't count).
alter table public.bill_reads
  add column if not exists device text,
  add column if not exists lead_email text,
  add column if not exists fuel text;
create index if not exists bill_reads_device_created on public.bill_reads (device, created_at desc);
create index if not exists bill_reads_lead_email_created on public.bill_reads (lead_email, created_at desc);

-- 2 Nov 2026: the yearly recap two weeks before renewal. The renewal date it
-- was last sent for, so it goes once per renewal.
alter table public.subscribers add column if not exists recap_sent_for date;

-- 2 Nov 2026: owner dashboard. Churn needs when a member cancelled, when it
-- ends and why (Stripe's cancel reason); the admin log records changes made
-- from the Members page. Only the server (secret key) reads or writes these.
alter table public.subscribers add column if not exists canceled_at timestamptz;
alter table public.subscribers add column if not exists cancel_at timestamptz;
alter table public.subscribers add column if not exists cancel_reason text;
alter table public.subscribers add column if not exists cancel_comment text;
create table if not exists public.admin_actions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  action text not null,     -- 'edit' | 'cancel_now' | 'cancel_at_period_end' | 'resume' | 'delete'
  member text not null,     -- the member's email (masked for deletions)
  detail jsonb not null default '{}'::jsonb
);
create index if not exists admin_actions_member on public.admin_actions (member, created_at desc);
alter table public.admin_actions enable row level security;
-- No policies: only the server touches this table.

-- 2 Nov 2026: owner-sent invites to leads (one every 30 days at most).
alter table public.leads add column if not exists invite_sent_at timestamptz;

-- 2 Nov 2026: page views and "on the site now" for the owner dashboard.
-- Anonymous: a random id per browser tab, the page path (no ? or #), the site
-- that sent them, phone/tablet/desktop. No name, email or IP address.
create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  sid text not null,
  path text not null,
  ref text,                            -- e.g. 'google.com', first page of a visit only
  device text,                         -- 'phone' | 'tablet' | 'desktop'
  first boolean not null default false, -- the page they landed on
  source text                          -- same as check_events.source
);
create index if not exists page_views_created on public.page_views (created_at desc);
create index if not exists page_views_sid on public.page_views (sid);
alter table public.page_views enable row level security;
create table if not exists public.live_sessions (
  sid text primary key,
  path text,
  last_seen timestamptz not null default now()
);
create index if not exists live_sessions_seen on public.live_sessions (last_seen desc);
alter table public.live_sessions enable row level security;
-- No policies: only the server (secret key) writes and reads these.

-- 2 Nov 2026: the cancellation email is sent once per cancellation.
alter table public.subscribers add column if not exists cancel_email_for text;

-- 2 Nov 2026: Google review requests. Who we've asked (at most twice), and
-- who clicked through. Google doesn't tell us who actually left a review.
alter table public.subscribers add column if not exists review_asks integer not null default 0;
alter table public.subscribers add column if not exists review_asked_at timestamptz;
alter table public.subscribers add column if not exists review_clicked_at timestamptz;
create table if not exists public.review_clicks (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  subscriber_id uuid,
  source text not null                 -- 'switched' | 'member' | 'reminder' | 'recap' | 'dashboard'
);
create index if not exists review_clicks_created on public.review_clicks (created_at desc);
alter table public.review_clicks enable row level security;
-- No policies: only the server (secret key) writes and reads these.

-- 2 Nov 2026: "Email me my results" on the dashboard, at most one every few minutes.
alter table public.subscribers add column if not exists results_emailed_at timestamptz;

-- 2 Nov 2026, one-off tidy (safe to run more than once): bills with one usage
-- price that were saved as "peak" / time of use. Their usage and rates become
-- single rate, as the bill really is.
update public.subscribers
   set anytime_kwh = peak_kwh, peak_kwh = 0, usage_mode = 'simple',
       tariff_type = case when tariff_type = 'time_of_use' then 'single_rate' else tariff_type end
 where coalesce(anytime_kwh, 0) = 0 and coalesce(peak_kwh, 0) > 0
   and coalesce(shoulder_kwh, 0) = 0 and coalesce(offpeak_kwh, 0) = 0;
update public.subscribers
   set current_rates = jsonb_set(jsonb_set(current_rates, '{anytime}', current_rates->'peak'), '{peak}', 'null'::jsonb)
 where current_rates is not null
   and jsonb_typeof(current_rates->'peak') = 'number'
   and coalesce(jsonb_typeof(current_rates->'anytime'), 'null') = 'null'
   and coalesce(jsonb_typeof(current_rates->'offpeak'), 'null') = 'null'
   and coalesce(jsonb_typeof(current_rates->'shoulder'), 'null') = 'null';

-- 2 Nov 2026: "Remind me" by email. One reminder per member: the day to send it,
-- and what they were looking at (retailer, plan, saving). Cleared once sent.
alter table public.subscribers add column if not exists switch_remind_on date;
alter table public.subscribers add column if not exists switch_remind_note jsonb;

-- 3 Nov 2026: the invite follow-up ("a look inside the dashboard"), sent once a week after the invite.
alter table public.leads add column if not exists invite_followup_at timestamptz;

-- 5 Nov 2026: forwarded bills. Each member's private address (the part before @bills.utilo.com.au),
-- and what last arrived there. Only the numbers from a bill are kept (inbox_pending until checked).
alter table public.subscribers add column if not exists bill_inbox text;
create unique index if not exists subscribers_bill_inbox_key on public.subscribers (bill_inbox) where bill_inbox is not null;
alter table public.subscribers add column if not exists inbox_last_at timestamptz;
alter table public.subscribers add column if not exists inbox_last_status text;
alter table public.subscribers add column if not exists inbox_last_email_id text;
alter table public.subscribers add column if not exists inbox_pending jsonb;
alter table public.subscribers add column if not exists inbox_gmail_code text;
alter table public.subscribers add column if not exists inbox_gmail_link text;

-- 5 Nov 2026: "find money on every bill". Has a Pensioner, Health Care or DVA Gold card (null: not asked).
alter table public.subscribers add column if not exists concession_card boolean;
-- 5 Nov 2026: money found on each bill (the running total on the dashboard, monthly email and renewal recap).
alter table public.subscribers add column if not exists money_found jsonb;

-- 8 Nov 2026: "why this bill went up". What each read bill showed beyond its
-- totals (supply charge a day, estimated read, tariff, concession, rebate and
-- other credits, fees), so the next bill can be explained against it.
alter table public.bills add column if not exists detail jsonb;

-- 9 Nov 2026: owner dashboard ad spend, per month and channel (Meta, ChatGPT,
-- Google, Other ads), for cost per free check and per member. Server only.
create table if not exists public.ad_spend (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  month date not null,
  channel text not null,
  amount numeric not null check (amount >= 0),
  unique (month, channel)
);
alter table public.ad_spend enable row level security;
-- No policies: only the server (secret key) reads and writes it.

-- 9 Nov 2026: time on site. Each visit (browser tab) keeps when it started,
-- the seconds it was open and in view, and pages seen. Kept 13 months.
alter table public.live_sessions add column if not exists started_at timestamptz;
alter table public.live_sessions add column if not exists active_seconds integer not null default 0;
alter table public.live_sessions add column if not exists pages integer not null default 0;
create index if not exists live_sessions_started on public.live_sessions (started_at desc);

-- 12 Nov 2026: real reviews shown on the home page, added by the owner on the
-- dashboard (copied word for word from Google or a member's email).
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  place text,
  stars smallint not null check (stars between 1 and 5),
  body text not null,
  source text not null default 'Google',
  review_date date,
  shown boolean not null default true
);
create index if not exists testimonials_created on public.testimonials (created_at desc);
alter table public.testimonials enable row level security;

-- 14 Nov 2026: reviews left on utilo.com.au/review wait for the owner's approval.
alter table public.testimonials add column if not exists email text;
alter table public.testimonials add column if not exists ip text;
alter table public.testimonials add column if not exists approved_at timestamptz;
create index if not exists testimonials_email on public.testimonials (email, created_at desc);

-- 7 Dec 2026: small business electricity. Each member and saved free check is
-- a 'home' (everyone until now) or a 'business' (priced on business plans).
alter table public.subscribers add column if not exists segment text not null default 'home' check (segment in ('home', 'business'));
alter table public.leads add column if not exists segment text not null default 'home' check (segment in ('home', 'business'));
create index if not exists subscribers_business on public.subscribers (id) where segment = 'business';
create index if not exists leads_business on public.leads (id) where segment = 'business';

-- 15 Dec 2026: free trials. When a member's 30-day free trial ends (their first charge).
alter table public.subscribers add column if not exists trial_ends_at timestamptz;
