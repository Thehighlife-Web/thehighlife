"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { gaId } from "@/data/site";

/**
 * Google Analytics 4: how many people visit, where they come from, which pages
 * and devices. Dashboard: analytics.google.com (Measurement ID in data/site.ts).
 * Clicks and recordings are Clarity's job (ClarityScript.tsx); this is traffic.
 *
 * Google's standard gtag.js snippet through next/script (afterInteractive).
 * Enhanced measurement is switched on in GA's stream settings, so scrolls,
 * outbound clicks, site search and page views are collected without extra code.
 *
 * Same exclusions as Clarity: not on /kiosk (in-store tablets) or /signage (TV
 * menu screens). Proteus's hosted checkout pages aren't tagged.
 *
 * Set gaId to "" to switch it off.
 */
export default function GoogleAnalytics() {
  const path = usePathname() ?? "";
  if (!gaId || path.startsWith("/kiosk") || path.startsWith("/signage")) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', ${JSON.stringify(gaId)});`}
      </Script>
    </>
  );
}
