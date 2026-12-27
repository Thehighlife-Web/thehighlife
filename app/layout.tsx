import type { Metadata } from "next";
import { Baloo_2 } from "next/font/google";
import "./globals.css";
import "./storefront.css";
import "./info-pages.css";
import "./store-products.css";
import "./entrance.css";
import "./light.css";
import "./light-pages.css";
import "./light-shop.css";
import "./light-cart.css";
import { THEME_KEY } from "@/lib/theme";
import AgeGate from "./components/AgeGate";
import PromoPopup from "./components/PromoPopup";
import OrderTypeGate from "./components/OrderTypeGate";
import { getOrderTypes } from "@/lib/orderTypes";
import WarnBand from "./components/WarnBand";
import ProteusLabColors from "./components/ProteusLabColors";
import ProductModalBack from "./components/ProductModalBack";
import ClarityScript from "./components/ClarityScript";
import GoogleAnalytics from "./components/GoogleAnalytics";
import { InlineScript } from "./components/InlineScript";

/**
 * The groovy display face. Self-hosted by Next at build time, so it renders
 * BYTE-IDENTICALLY on the kiosk, phones and desktop — no more per-device
 * fallback to Arial Rounded / SF Rounded / Roboto. Baloo 2 is the closest
 * free match to the rounded bold look, and pairs with the bubble logo.
 */
const groovy = Baloo_2({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-groovy",
  display: "swap",
});

export const metadata: Metadata = {
  // Canonical domain: makes page/OG/canonical URLs absolute and points them at
  // the real domain (not the *.netlify.app address), so Google attributes all
  // ranking to thehighlifeny.com.
  metadataBase: new URL("https://thehighlifeny.com"),
  title: "The High Life Dispensary | West Babylon, NY",
  description:
    "Licensed New York adult-use dispensary in West Babylon. The brands you love, tested and shelf-ready, with fresh deals every week. Must be 21+.",
  // Proves ownership of the domain to Google Search Console, which is what lets us
  // submit the sitemap and request indexing instead of waiting to be crawled.
  verification: { google: "P8e49ANLDTQb-NkaXCUN6tvy3x6wDKkOl55XqzX2nvg" },
};

/**
 * Runs synchronously while the browser parses the HTML — BEFORE first paint.
 * These CSS attributes depend on client-only state:
 *   1. data-age="ok"  — hides the 21+ gate for visitors who already confirmed,
 *                       with no flash of the gate (see Next.js "Preventing Flash
 *                       Before Hydration"). Absent = gate shows + scroll locked,
 *                       so it fails CLOSED.
 *   2. data-today="N" — highlights today's row in the hours table, in the STORE's
 *                       timezone (America/New_York), not the visitor's.
 *   3. data-theme="light" — only when previously chosen on this browser.
 */
const BOOT_SCRIPT = `(function(){
// Dark is the storefront default, regardless of the operating system.
try{if(!/^\\/(kiosk|signage)(\\/|$)/.test(location.pathname)&&localStorage.getItem("${THEME_KEY}")==="light"){
  document.documentElement.dataset.theme="light";
}}catch(e){}
// Password reset. Proteus emails a link to the site ROOT as
// "?action=newpass&u=UUID", but JSCart only reads those params where the widget
// is mounted — so on the homepage nothing handled them and the visitor just
// landed on the store, unable to set a new password. Forward to /menu with the
// query intact and JSCart takes it from there (it validates the uuid and opens
// the Set New Password panel). Runs first and pre-paint, so no homepage flash.
//
// Skip the redirect wherever the widget ALREADY exists (/menu, /deals, /kiosk):
// it handles the params in place, and on /kiosk a redirect would be actively
// harmful — leaving /kiosk drops the tablet out of kiosk mode.
try{var _p=new URLSearchParams(location.search),_pn=location.pathname;
if(_p.get("action")==="newpass"&&_p.get("u")&&
_pn.indexOf("/menu")!==0&&_pn.indexOf("/deals")!==0&&_pn.indexOf("/kiosk")!==0){
location.replace("/menu"+location.search+location.hash);return}}catch(e){}
// Shared-tablet privacy. JSCart's kiosk reset clears the cart and signs the
// customer out (kioskFullReset -> clearAuthToken + reload), but it does NOT clear
// two things it persists per DEVICE rather than per customer:
//   proteus_recent_<client>   - recently viewed products
//   proteus_wishlist_<client> - saved favourites
// On a tablet on the shop floor that means the next customer sees what the last
// one browsed and saved. Wipe them on every /kiosk load — the kiosk reloads after
// each reset and each order, so every customer starts clean. Done here, before the
// widget script loads, because the widget reads them into memory at init.
// Auth and cart are deliberately left alone: the widget already handles those, and
// clearing auth here would sign a shopper out when they return from checkout.
try{if(location.pathname.indexOf("/kiosk")===0){
localStorage.removeItem("proteus_recent_highlife");
localStorage.removeItem("proteus_wishlist_highlife")}}catch(e){}
// Skip JSCart’s KIOSK SETUP dialog. Its check is "if (!kioskSettings) showKioskSetup()"
// and it runs BEFORE the lockSelections branch, so a tablet whose storage has been
// cleared greets the next CUSTOMER with a staff form asking for shop type, timeout
// and an exit PIN. Seeding the key the widget reads sends it straight to the shop.
//
// Only when absent, so a device someone configured by hand (and its PIN) is left alone.
// Deliberately minimal: no locationId (one location, the widget picks it), and NO
// timeout — kioskTimeoutMs() is "kioskSettings.timeout || config.kioskTimeout", so
// omitting it keeps the kioskTimeout prop in ProteusShop as the single source.
try{if(location.pathname.indexOf("/kiosk")===0){
var _kk="proteus_kiosk_highlife";
if(!localStorage.getItem(_kk)){
localStorage.setItem(_kk,JSON.stringify({shopType:"pickup",pin:""}))}}}catch(e){}
// Don't offer the customer the EXIT KIOSK prompt on the way back from checkout.
//
// checkout() stamps kiosk=1 onto the return URL it hands Proteus:
//     if (!/[?&]kiosk=/.test(base)) kioskReturnUrl = base + '?kiosk=1'
// and the bootstrap reads that same param as a STAFF request to leave:
//     else if (kioskParamPresent && wasKioskEngaged && !urlParams.has('orderComplete'))
//         showKioskExitPrompt();
// Those two cannot tell each other apart. Finish an order and orderComplete
// saves you; tap "go back" instead and the widget hands the customer a dialog
// whose Exit button ends kiosk mode — with no PIN, because the check is
// "if (pin && val !== pin)" and the PIN we seed above is empty. So a customer
// changing their mind at checkout could drop the tablet out of kiosk mode.
//
// Dropping the param costs nothing: isKioskRequested() falls back to
// config.kiosk === true, which /kiosk passes, so kiosk mode stays on. The
// post-order path keeps working too — kioskJustOrdered keys off that same
// kioskRequested, not off the param. The widget already cleans this param out
// of the address bar itself and leans on sessionStorage to remember.
//
// staff=1 keeps a deliberate way in: /kiosk?kiosk=1&staff=1 still shows the
// prompt. Customers have no way to reach that; the return URL never carries it.
try{if(location.pathname.indexOf("/kiosk")===0){
var _u=new URL(location.href);
if(_u.searchParams.has("kiosk")&&_u.searchParams.get("staff")!=="1"){
_u.searchParams.delete("kiosk");
var _qs=_u.searchParams.toString();
history.replaceState(null,"",_u.pathname+(_qs?"?"+_qs:"")+_u.hash)}}}catch(e){}
// In-store signage (/signage) is inside a 21+-verified space — bypass the gate
// before first paint so a TV never shows the "Are you 21?" prompt.
// /kiosk is the in-store tablet: ID is checked at the door, so the gate is wrong
// there for the same reason it's wrong on signage. CSS in globals.css backs this
// up (.kiosk-page) so the kiosk works even if this script never runs.
try{if(location.pathname.indexOf("/signage")===0||location.pathname.indexOf("/kiosk")===0){document.documentElement.setAttribute("data-age","ok")}}catch(e){}
// sessionStorage, NOT localStorage and NOT a cookie: browsers scope it to one
// tab, so every new tab asks again. The old cookie lasted a year across every
// tab, which is why the gate looked like it had stopped working on desktop.
var aged=false;
${process.env.HL_DEPLOY_PREVIEW === "true" ? `
// On this preview link only, refresh to test both prompts from the beginning.
// This can only request a new confirmation, never grant one.
try{if(location.pathname==="/"&&new URLSearchParams(location.search).get("intro")==="1"){
  sessionStorage.removeItem("hl_age_verified");
  sessionStorage.removeItem("hl_shoptype_asked");
}}catch(e){}
` : ""}
try{aged=sessionStorage.getItem("hl_age_verified")==="1";
if(aged){document.documentElement.setAttribute("data-age","ok")}}catch(e){
// Only when sessionStorage itself is unavailable: in-app browsers
// (Instagram/TikTok/FB) wipe storage between pages, and without this they'd be
// gated on every single page. Arriving FROM our own site means the gate was
// already cleared — it's a full-screen blocker, so no internal link is
// reachable before accepting. Normal browsers never reach this, which is what
// keeps the per-tab promise.
try{if(document.referrer&&document.referrer.indexOf(location.origin+"/")===0){document.documentElement.setAttribute("data-age","ok")}}catch(e2){}
}
try{var d=new Date().toLocaleString("en-US",{timeZone:"America/New_York",weekday:"short"}),
m={Mon:0,Tue:1,Wed:2,Thu:3,Fri:4,Sat:5,Sun:6};
if(m[d]!==undefined){document.documentElement.setAttribute("data-today",String(m[d]))}}catch(e){}
})();`;

/**
 * ⚠️ The age gate's flag is NOT rendered server-side any more, and must not be.
 *
 * It used to be: the server read a 1-year cookie and baked data-age="ok" into
 * the HTML. That was done because iOS Safari dropped the attribute the boot
 * script set — React discards DOM attributes it doesn't own when it hydrates —
 * so the gate came back on every page load on iPhones.
 *
 * But a cookie is shared by every tab and window, so that same flag meant a
 * desktop visitor was asked once and then never again for a year. The gate
 * looked broken because it effectively was.
 *
 * Now the answer lives in sessionStorage, which is per tab, and the iOS problem
 * is handled where it belongs: AgeGate reads that value into React state and
 * re-asserts the attribute, so React owns the decision and no re-render can
 * drop it. Nothing here has to know.
 */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={groovy.variable} suppressHydrationWarning>
      <head>
        <InlineScript html={BOOT_SCRIPT} />
        {/*
          Warm up the shop's hosts before anything asks for them.

          ProteusShop creates the JSCart <script> inside a useEffect, so the browser
          doesn't even learn cart.proteus420.com exists until our JS has downloaded,
          parsed and hydrated — and only THEN does it start a DNS lookup and TLS
          handshake for a ~570KB script. That's a long serial chain on a phone.

          preconnect does the DNS + TCP + TLS up front, in parallel with our own
          bundle, so the moment the effect runs the connection is already open.
          Costs a few bytes of HTML and no requests.

          The other three are hosts JSCart itself reaches for once it boots:
          Font Awesome (~100KB) and the two image hosts serving product artwork.
        */}
        {/* Both hosts are in play: the widget script and checkout come from our own
            cart subdomain, while the product/cart/auth APIs still resolve on
            proteus420 (see the baseUrl note in ProteusShop). */}
        <link rel="preconnect" href="https://cart.thehighlifeny.com" />
        <link rel="preconnect" href="https://cart.proteus420.com" />
        <link rel="preconnect" href="https://cdnjs.cloudflare.com" crossOrigin="" />
        <link rel="preconnect" href="https://proteusimages.s3.us-west-1.amazonaws.com" />
        <link rel="dns-prefetch" href="https://d3ilo4wq1uvg39.cloudfront.net" />
      </head>
      <body>
        {/* Gate is always in the DOM; CSS decides whether it's visible. */}
        <AgeGate />
        {/* Promo pop-up — shows after the gate, once a day, and stops on its own. */}
        <PromoPopup />
        {/* Asks pickup / curbside / delivery once, after the gate, before any
            shopping — so JSCart doesn't ask mid-browse. Options come from
            Proteus, so a service the shop has switched off is never offered. */}
        <OrderTypeGate options={await getOrderTypes()}>
          {children}
        </OrderTypeGate>
        {/* Colour-codes every cannabinoid the cart shows (Lab Results box, lab
            badges, the THC/CBD chips on product cards), on every page. Makes no
            requests. */}
        <ProteusLabColors />
        {/* A second "← Back" at the bottom of the product pop-up. No requests. */}
        <ProductModalBack />
        {/* Keep review traffic out of the store's session recordings and sales funnel. */}
        {process.env.HL_DEPLOY_PREVIEW !== "true" && (
          <>
            <ClarityScript />
            <GoogleAnalytics />
          </>
        )}
        <WarnBand />
      </body>
    </html>
  );
}
