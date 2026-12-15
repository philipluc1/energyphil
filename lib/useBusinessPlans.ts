"use client";
import { useEffect, useState } from "react";
import type { PlanRow } from "./plans";

// The business plans (Dec 2026), fetched only when a page needs them, so
// home checks and home dashboards stay the same size. Loading the module also
// registers the business plans' discounts and fixed-price flags.

let cache: readonly PlanRow[] | null = null;
let loading: Promise<readonly PlanRow[]> | null = null;

export function loadBusinessPlans(): Promise<readonly PlanRow[]> {
  if (!loading) {
    loading = import("./businessPlans").then((m) => (cache = m.BUSINESS_PLANS));
    // A failed load (offline) can be tried again next time.
    loading.catch(() => { loading = null; });
  }
  return loading;
}

/** The business plans when `on`, null while they load (or when not `on`). */
export function useBusinessPlans(on: boolean): readonly PlanRow[] | null {
  const [plans, setPlans] = useState<readonly PlanRow[] | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    loadBusinessPlans().then((p) => { if (live) setPlans(p); }).catch(() => { /* stays loading; the page says so */ });
    return () => { live = false; };
  }, [on]);
  return on ? plans ?? cache : null;
}
