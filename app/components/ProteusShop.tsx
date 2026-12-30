"use client";

import { useEffect, useRef } from "react";
import { shopReady } from "@/lib/cart";
import AccountLinkPrompt from "./AccountLinkPrompt";
import ProteusTextFix from "./ProteusTextFix";
import AuthModalGuard from "./AuthModalGuard";
import ProteusDateInputFix from "./ProteusDateInputFix";
import ProteusCouponPrice from "./ProteusCouponPrice";
import ProductCards from "./ProductCards";
import ProteusSearchFix from "./ProteusSearchFix";
import MenuFacets from "./MenuFacets";
import ProteusSortFix from "./ProteusSortFix";
import ProteusConfigFix from "./ProteusConfigFix";
import PickupTimeHint from "./PickupTimeHint";
import SidebarFilters from "./SidebarFilters";
import ProductViewToggle from "./ProductViewToggle";
import ProteusStockLimit from "./ProteusStockLimit";
import KioskQuickAuth from "./KioskQuickAuth";
import KioskAuthTrace from "./KioskAuthTrace";
import LicenseExpiryGuard from "./LicenseExpiryGuard";
import FavoritesNav from "./FavoritesNav";
import BundleAddAll from "./BundleAddAll";
import { PROTEUS_STOCK_KIOSK, PROTEUS_STOCK_WEBSITE } from "@/data/proteus-stock";
import { installCheckoutTracking, onCartUpdate, primeCartTracking } from "@/lib/analytics";

/**
 * Embeds Proteus's JSCart widget (the store's real cart / checkout / delivery /
 * ID-upload / accounts) inside our custom site. The widget is a self-contained
 * script that mounts into #proteus_shop and runs its own SPA — we just load it
 * and call ProteusWidget.init(). React never touches the div's children, so the
 * widget's DOM and React don't fight.
 *
 * This is THE shop: browse, cart, checkout, accounts, pickup/delivery. Skinned
 * to the brand via the `#proteus_shop` rules in globals.css.
 * Recipe reverse-engineered from the live embed on thehighlifeny.com/shop.
 */
export const WIDGET_SRC = "https://cart.thehighlifeny.com/cart-widget.js.cfm?v=4";

/** Container used while running stock Proteus (data/proteus-stock.ts). */
const STOCK_CONTAINER_ID = "proteus_stock";

// The widget attaches a global; it's untyped.
declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ProteusWidget?: any;
  }
}

/**
 * `kiosk` turns on JSCart's OWN kiosk runtime (a module already inside the
 * widget, off by default): full-screen takeover, an inactivity timeout that
 * resets the cart for the next customer, a reset after each order, a PIN-gated
 * staff exit, bigger touch targets, and orders flagged `kiosk` in Proteus.
 * Used by /kiosk for the in-store tablets. Requires mode "full", which we
 * already pass. `kioskTimeout` is in MINUTES.
 *
 * `viewToggle` adds the Cards / List switch above the product grid (/menu and
 * /kiosk; not the homepage shelf or /deals).
 */
export default function ProteusShop({
  kiosk = false,
  kioskTimeout = 3,
  viewToggle = false,
  onReady,
}: {
  kiosk?: boolean;
  kioskTimeout?: number;
  viewToggle?: boolean;
  onReady?: () => Promise<void>;
} = {}) {
  const started = useRef(false);
  // The kiosk and the website have separate switches (data/proteus-stock.ts).
  const stock = kiosk ? PROTEUS_STOCK_KIOSK : PROTEUS_STOCK_WEBSITE;

  // The site sets `scroll-behavior: smooth` on <html> (for homepage anchor
  // jumps). On this page the widget lazy-loads dozens of product images, and
  // each reflow restarts the in-flight smooth-scroll animation — which makes the
  // page feel frozen / impossible to scroll. Force instant scrolling while the
  // shop is mounted, and restore on unmount.
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    return () => {
      html.style.scrollBehavior = prev;
    };
  }, []);

  // Google Analytics begin_checkout when the cart is posted to Proteus's checkout.
  useEffect(() => installCheckoutTracking(() => window.ProteusWidget?.getCart?.()), []);

  useEffect(() => {
    // init() resolves after the initial products render. getBrands() can
    // return data much earlier, while a pending render can still erase a cart.
    const start = async () => {
      if (!window.ProteusWidget) return;
      const query = new URLSearchParams(location.search);
      if (stock) {
        // Stock: Proteus's own embed recipe and nothing else. Every other option is
        // left at JSCart's defaults — light theme, "Shop Products", their checkout
        // address, their sign-in screens, guest checkout as their server allows.
        // See data/proteus-stock.ts.
        document.documentElement.setAttribute("data-proteus-stock", "");
        await window.ProteusWidget.init({
          client: "highlife",
          mode: "full",
          containerId: STOCK_CONTAINER_ID,
          onCartUpdate, // GA add_to_cart (lib/analytics.ts)
        });
        primeCartTracking(() => window.ProteusWidget?.getCart?.());
        await shopReady(query);
        return;
      }
      await window.ProteusWidget.init({
        client: "highlife",
        mode: "full",
        containerId: "proteus_shop",
        // Google Analytics add_to_cart: JSCart calls this on every cart save
        // (lib/analytics.ts reports only what went up). No-op where GA isn't loaded.
        onCartUpdate,
        showCategories: true,
        showSearch: true,
        showBrandFilter: true,
        showSort: true,
        theme: "dark", // brand skin lives in globals.css (#proteus_shop)
        // Terpene levels on the product page / pop-up. JSCart only draws its
        // Terpenes box (Proteus's server-built product.terpenePanel, already in
        // the product response — no extra request) when this is on; it defaults
        // to false. It also switches on package-level lab badges (shown only when
        // a product has no Cannabinoids box) and an "All Lab Results" test table;
        // that table is hidden in globals.css — only terpenes were asked for.
        showPackageLabs: true,
        headerTitle: "Shop The High Life",
        logoImage: "",
        // WHERE CHECKOUT GOES — differs on purpose between the website and the kiosk.
        //
        // Website: the High Life domain. Proteus's white-label host serves the same
        // cart, so the only thing that changes is the hostname in the address bar at
        // the moment someone is deciding whether to trust us with their details.
        //
        // Kiosk: the SAME host that issues the login token. Sign-in calls
        //     baseUrl + "/highlife/api_auth.cfm"  ->  cart.proteus420.com
        // and checkout posts that token to checkoutUrl + "/checkout_init.cfm". Sent to
        // a different host, kiosk customers were being asked to sign in a second time
        // on Proteus's checkout page. This is exactly what Proteus's own hosted kiosk
        // does — cart.proteus420.com/highlife/kiosk/index.cfm sets
        //     checkoutUrl: window.location.origin + pathname.replace(/\/kiosk.../, '')
        // which resolves to the same value as below, with the comment that a
        // different host means "the cookie is lost". It costs nothing here: a locked
        // tablet has no address bar, so the branded hostname buys nobody anything.
        //
        // ⚠️ The kiosk value keeps the /highlife client segment; the website's does
        // not. The white-label host serves at its ROOT (so /highlife 404s there),
        // while cart.proteus420.com serves under /highlife. Don't "tidy" them to match.
        //
        // ⚠️ Do NOT also set `baseUrl`. It looks like the obvious next step and it
        // takes the shop down. The widget builds API calls as
        //     baseUrl + "/" + client + "/api_cart_v2.cfm"
        // and the white-label host does not serve that path at all. So baseUrl stays
        // unset and keeps defaulting to cart.proteus420.com, on both surfaces.
        checkoutUrl: kiosk
          ? "https://cart.proteus420.com/highlife"
          : "https://cart.thehighlifeny.com",
        // Guest / anonymous checkout OFF — everywhere, kiosk and public site alike.
        // An unidentified order isn't something a licensed dispensary can take; every
        // order has to tie to a customer.
        //
        // This MUST be passed explicitly. JSCart's own default is anonCheckout:true,
        // so omitting it leaves guest checkout switched ON — which it silently was,
        // under a comment here that claimed the opposite.
        //
        // Client-side only: this removes the "Continue as Guest" button from the
        // checkout choice screen. checkout_init.cfm gates the actual guest order on
        // Proteus's own anonCheckout setting, so it needs turning off there too.
        anonCheckout: false,
        // Kiosk-only config. None of this changes how the public site behaves.
        //
        // quickCheckout: phone + birthdate. Nobody types an email and password
        //   standing at a tablet.
        // collapseCategories reclaims the fixed 240px category sidebar into a drawer.
        //   JSCart added it for exactly this case: on a portrait kiosk that sidebar
        //   costs a third of the width and squeezes the grid down a column. The
        //   horizontal category chips stay on screen, so navigation isn't lost.
        ...(kiosk
          ? {
              kiosk: true,
              kioskTimeout,
              quickCheckout: true,
              collapseCategories: true,
              // Skip JSCart’s own KIOSK SETUP dialog. Without this a tablet whose storage
              //   has been cleared greets the next CUSTOMER with a staff config form asking
              //   for shop type, timeout and an exit PIN. There is nothing to ask: this store
              //   has one location and pickup only (the locations API returns exactly that),
              //   so config.shopType is the answer and neither modal is needed.
              //   It also stops a customer tapping the location chip into a store picker.
              //
              //   Side effect worth knowing: that dialog was also the ONLY way to set the
              //   staff exit PIN — the widget exposes no config option for it — so kiosk mode
              //   can now be exited without one. Fine on a tablet locked to this URL with no
              //   address bar; it is not a customer-reachable control.
              //
              //   It also settles a conflict: the dialog wrote a per-device timeout that
              //   OVERRODE kioskTimeout here (kioskSettings.timeout || config.kioskTimeout).
              //   With no dialog nothing is written, so this prop is the single source.
              lockSelections: true,
            }
          : {}),
      });
      // The cart JSCart just restored is the starting point, not an add.
      primeCartTracking(() => window.ProteusWidget?.getCart?.());
      await shopReady(query);
    };

    const failed = () => {
      document.getElementById("hl-load-status")?.setAttribute("data-failed", "");
    };
    const init = () => {
      void start().then(onReady).catch(failed);
    };

    // While the age gate is up, CSS hides the rest of the document. The
    // widget expects a visible host and can lock up while trying to render
    // inside that hidden tree. Load only once the storefront is visible.
    const html = document.documentElement;
    const load = () => {
      if (started.current || (!kiosk && html.getAttribute("data-age") !== "ok")) return;
      started.current = true;
      observer.disconnect();
      if (window.ProteusWidget) {
        init();
        return;
      }
      let script = document.querySelector<HTMLScriptElement>(`script[src="${WIDGET_SRC}"]`);
      if (script) {
        script.addEventListener("load", init, { once: true });
        script.addEventListener("error", failed, { once: true });
        return;
      }
      script = document.createElement("script");
      script.src = WIDGET_SRC;
      script.async = true;
      script.onload = init;
      script.onerror = failed;
      document.body.appendChild(script);
    };
    if (started.current) return;
    const observer = new MutationObserver(load);
    observer.observe(html, { attributes: true, attributeFilter: ["data-age"] });
    load();
    return () => observer.disconnect();
  }, [kiosk, kioskTimeout, stock, onReady]);

  if (stock) {
    // A different id on purpose: every brand-skin rule in globals.css is scoped to
    // #proteus_shop, so a stock container matches none of them and nothing had to
    // be deleted. None of our patch components mount either.
    return <div id={STOCK_CONTAINER_ID} />;
  }

  return (
    <>
      {/* Both of these patch the widget's own DOM, so they live here and cover every
          route it runs on — /menu, /deals and /kiosk. */}
      {/* Repairs the registration config Proteus serves us: forces 21+, and reveals
          required fields their config hides (howcontact, which silently blocked every
          signup). Must mount before the widget script loads — see the component. */}
      <ProteusConfigFix />
      {/* Repairs mojibake in JSCart's copy (their source file is double-encoded). */}
      <ProteusTextFix />
      {/* Keeps the sign-in modal from closing on a retargeted click while typing. */}
      <AuthModalGuard />
      {/* Quick sign-in: type the birthdate instead of wheeling a calendar back
          thirty years. Their registration form already works this way. */}
      <ProteusDateInputFix />
      {/* Caps the quantity stepper at real stock. Silent — no count is shown. */}
      <ProteusStockLimit />
      {/* Search: corrects the 404 path JSCart uses for suggestions, and puts the typed
          words the way Proteus can match them ("flyweight" → "fly weight"). */}
      <ProteusSearchFix />
      {/* Filter by Sativa / Indica / Hybrid and by cannabinoid. Must sit between the
          search and sort fixes (see the component). Menu and kiosk only, like the
          Cards / List switch: the other embeds hide the shop's filters. */}
      {viewToggle && <MenuFacets />}
      {/* Puts "Price" and "Name" sorts in the right order — Proteus returns them mixed. */}
      <ProteusSortFix />
      {/* Shows what a percent-off coupon brings a product down to, on the card,
          instead of only on the checkout screen. Percent coupons only. */}
      <ProteusCouponPrice />
      {/* Every product card in the same order: brand, name, type · size · strain, THC,
          price — instead of Proteus's "Brand | Flower | 3.5g | Name" in one line. */}
      <ProductCards />
      {/* Kiosk: checkout opens straight on phone + birthday. The "Sign In or Quick
          Checkout?" screen is skipped — most customers here have a passwordless
          in-store account and cannot be expected to know which door is theirs. */}
      {kiosk && <KioskQuickAuth />}
      {/* TEMPORARY: records what Proteus's quick login returns and what leaves in
          the checkout POST, to settle the first-time-customer double sign-in.
          Silent — the panel only appears with ?diag=1. Comes out when we know. */}
      {kiosk && <KioskAuthTrace />}
      {/* Offers a way forward when someone registers an email that already exists in
          Proteus from an in-store visit. */}
      <AccountLinkPrompt />
      {/* Sign-up (and profile edit) with an expired driver's license is stopped
          before JSCart sends anything to Proteus. Website and kiosk. */}
      <LicenseExpiryGuard />
      {/* Asks online shoppers to put their pickup time in Proteus's checkout Notes
          field — the only channel that carries one onto the real order. Off on the
          kiosk, where the shopper is already in the building. */}
      {!kiosk && <PickupTimeHint />}
      {/* Filters (brands, sort) live in the sidebar under All Products, not above
          the products. On phones and the kiosk (sidebar is a drawer): the
          "Sort by ▾ … Filters" row above the products, Brand in the Filters panel. */}
      <SidebarFilters />
      {/* "♥ My Favorites" in the sidebar's Browse list; opens JSCart's favorites
          page. Kiosk: cleared for each new shopper. */}
      <FavoritesNav kiosk={kiosk} />
      {/* "Add whole bundle to cart" on a bundle deal's own page (deal named
          "… BUNDLE …" in Proteus, 2–8 products): one tap adds every item. */}
      <BundleAddAll />
      {/* Cards / List switch at the right of the heading above the products. */}
      {viewToggle && <ProductViewToggle kiosk={kiosk} />}
      <div id="proteus_shop" className="proteus-full-container" />
      {!kiosk && (
        <div id="hl-load-status" className="hl-shop-loading" role="status">
          <span>Loading the shop…</span>
          <span>We couldn’t load the shop.</span>
          <button type="button" onClick={() => window.location.reload()}>Reload</button>
        </div>
      )}
    </>
  );
}
