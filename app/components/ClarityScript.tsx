"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { clarityId } from "@/data/site";

/**
 * Microsoft Clarity: click heatmaps, scroll maps and anonymised session
 * recordings, so the store can see which buttons people click and where they
 * gravitate. Dashboard: clarity.microsoft.com (project id in data/site.ts).
 *
 * Clarity's own loader, unchanged, through next/script (afterInteractive: after
 * the page is usable, never in its way). Typed-in form details are masked by
 * Clarity's default settings — keep masking on in the dashboard.
 *
 * Skipped on /kiosk (in-store tablets) and /signage (TV menu screens): those
 * are shop-floor devices, not customers, and would swamp the data. Proteus's
 * hosted checkout pages (cart.thehighlifeny.com) are theirs, so they aren't
 * covered either.
 *
 * Set clarityId to "" to switch it off.
 */
export default function ClarityScript() {
  const path = usePathname() ?? "";
  if (!clarityId || path.startsWith("/kiosk") || path.startsWith("/signage")) return null;

  return (
    <Script id="ms-clarity" strategy="afterInteractive">
      {`(function(c,l,a,r,i,t,y){
  c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
  t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
  y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window, document, "clarity", "script", ${JSON.stringify(clarityId)});`}
    </Script>
  );
}
