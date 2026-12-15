"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { adPageView } from "@/lib/adPixels";

// 15 Dec 2026: Meta pixel / Google Ads tag page views, only for visitors who
// came from those ads (see lib/adPixels.ts for the privacy rules).
export default function AdPixels() {
  const pathname = usePathname();
  useEffect(() => {
    adPageView();
  }, [pathname]);
  return null;
}
