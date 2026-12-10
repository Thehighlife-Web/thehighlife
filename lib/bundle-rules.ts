/**
 * Bundle deals: what counts as one, shared by the Deals page tile
 * (lib/bundles.ts, components/BundleDeals.tsx) and the button on a bundle
 * deal's own page (components/BundleAddAll.tsx).
 *
 * A bundle is a Proteus deal with the word BUNDLE in its name that has 2–8
 * products — e.g. "THE POUCH $45 BUNDLE VALUE OF $85 1 8TH 2 PRE ROLLS AND 1
 * EDIBLE" (deal 346, 4 products). The store makes a new one entirely in
 * Proteus, by naming the deal "… BUNDLE …"; no code change. The product limit
 * keeps a big deal that happens to say "bundle" from becoming a button that
 * adds a whole category.
 *
 * Proteus prices the order; the site only adds the items. So nothing here
 * promises a total — the button says the bundle price is applied at checkout.
 */
export const BUNDLE_MIN_ITEMS = 2;
export const BUNDLE_MAX_ITEMS = 8;

export function isBundleName(...texts: Array<string | null | undefined>): boolean {
  return texts.some((t) => /\bbundles?\b/i.test(t || ""));
}

export function bundleSize(n: number): boolean {
  return n >= BUNDLE_MIN_ITEMS && n <= BUNDLE_MAX_ITEMS;
}

/** The line under the button, on both. */
export const BUNDLE_NOTE = "Bundle price with tax is applied at checkout.";

export function resultText(added: number, total: number): string {
  if (added >= total) return `✓ All ${total} added to your cart.`;
  if (added <= 0) return "Couldn't add the bundle — some items may be sold out.";
  return `Only ${added} of ${total} could be added — check your cart.`;
}

/**
 * JSCart shows an "Added to cart!" toast per item; four at once stack on top of
 * each other. While a bundle goes in they're hidden (globals.css,
 * html.hl-quiet-toasts) and the bundle's own message says what happened.
 * Its toasts disappear on their own after ~2.3s. If the store turns on JSCart's
 * "addToCartPopup" setting, the popup it opens instead stays up for 6s, so it's
 * closed at the end rather than reappearing.
 */
let quietTimer: ReturnType<typeof setTimeout> | null = null;
export function quietToasts(ms = 2600): void {
  const root = document.documentElement;
  root.classList.add("hl-quiet-toasts");
  if (quietTimer) clearTimeout(quietTimer);
  quietTimer = setTimeout(() => {
    document.getElementById("proteus-cart-popup")?.remove();
    root.classList.remove("hl-quiet-toasts");
    quietTimer = null;
  }, ms);
}
