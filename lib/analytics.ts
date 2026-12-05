/**
 * Google Analytics 4 shopping events from Proteus's cart (JSCart).
 *
 *   add_to_cart     every time something goes into the cart, from ANY button:
 *                   product cards, the product pop-up, deals, the homepage shelf.
 *   begin_checkout  when the cart is handed to Proteus's checkout.
 *
 * ── HOW ──────────────────────────────────────────────────────────────────────
 * add_to_cart: JSCart calls config.onCartUpdate(cart) on every save. We keep the
 * quantity of each line from the last save and report only what went UP, with
 * how many. A cart restored from storage when the shop starts is the baseline,
 * not an add (primeCartTracking runs right after init, when JSCart has already
 * loaded it synchronously). Lowering a quantity or removing a line reports
 * nothing.
 *
 * begin_checkout: checkout is a form JSCart builds and posts to
 * checkout_init.cfm with form.submit(), which fires no submit event, so
 * HTMLFormElement.prototype.submit is wrapped (same technique as
 * KioskAuthTrace.tsx). The wrapper only reads the cart and reports; the submit
 * itself goes ahead untouched and undelayed. GA4 sends with sendBeacon, which
 * survives the page leaving for Proteus.
 *
 * Every entry point is wrapped in try/catch: analytics must never be the reason
 * an add or a checkout fails. If GA isn't on the page (kiosk, signage, gaId ""),
 * nothing is sent.
 */

type CartItem = {
  id?: number | string;
  name?: string;
  price?: number | string;
  qty?: number | string;
  pricetype?: number | string;
  sizeLabel?: string;
};
type Cart = { items?: CartItem[] } | null | undefined;
type Gtag = (...args: unknown[]) => void;

type GaItem = {
  item_id: string;
  item_name: string;
  price: number;
  quantity: number;
  item_variant?: string;
};

function gtag(): Gtag | null {
  const g = (window as unknown as { gtag?: Gtag }).gtag;
  return typeof g === "function" ? g : null;
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const round2 = (n: number) => Math.round(n * 100) / 100;

/** One cart line = a product at a price type (JSCart keeps those apart). */
const lineKey = (i: CartItem) => `${i.id ?? ""}|${i.pricetype ?? ""}`;

const toGaItem = (i: CartItem, quantity: number): GaItem => ({
  item_id: String(i.id ?? ""),
  item_name: String(i.name ?? ""),
  price: round2(num(i.price)),
  quantity,
  ...(i.sizeLabel ? { item_variant: i.sizeLabel } : {}),
});

const valueOf = (items: GaItem[]) => round2(items.reduce((s, i) => s + i.price * i.quantity, 0));

function quantities(cart: Cart): Map<string, number> {
  const m = new Map<string, number>();
  for (const i of cart?.items ?? []) m.set(lineKey(i), (m.get(lineKey(i)) ?? 0) + num(i.qty));
  return m;
}

/** Quantity per line at the last save. null = no baseline yet. */
let lastQty: Map<string, number> | null = null;

/** Call right after ProteusWidget.init(): the restored cart is the starting point. */
export function primeCartTracking(getCart: () => Cart): void {
  try {
    const cart = getCart();
    lastQty = cart ? quantities(cart) : null;
  } catch {
    lastQty = null;
  }
}

/** JSCart's config.onCartUpdate. Reports add_to_cart for whatever went up. */
export function onCartUpdate(cart: Cart): void {
  try {
    const now = quantities(cart);
    const before = lastQty;
    lastQty = now;
    if (!before) return; // first sight of the cart: baseline only
    const g = gtag();
    if (!g) return;

    const added: GaItem[] = [];
    const done = new Set<string>();
    for (const i of cart?.items ?? []) {
      const k = lineKey(i);
      if (done.has(k)) continue;
      done.add(k);
      const delta = (now.get(k) ?? 0) - (before.get(k) ?? 0);
      if (delta > 0) added.push(toGaItem(i, delta));
    }
    if (!added.length) return;
    g("event", "add_to_cart", { currency: "USD", value: valueOf(added), items: added });
  } catch {
    /* never break the cart */
  }
}

let lastCheckoutAt = 0;

function trackBeginCheckout(cart: Cart): void {
  const g = gtag();
  if (!g) return;
  const now = Date.now();
  if (now - lastCheckoutAt < 3000) return; // one checkout, one event
  lastCheckoutAt = now;
  const items = (cart?.items ?? []).map((i) => toGaItem(i, num(i.qty)));
  g("event", "begin_checkout", { currency: "USD", value: valueOf(items), items });
}

const isCheckoutForm = (form: HTMLFormElement | null) =>
  !!form && /\/checkout_init\.cfm/i.test(form.getAttribute("action") || form.action || "");

/**
 * Reports begin_checkout when JSCart posts the cart to Proteus's checkout.
 * Returns an uninstall function.
 */
export function installCheckoutTracking(getCart: () => Cart): () => void {
  type Patched = typeof HTMLFormElement.prototype.submit & { __hlGaCheckout?: true };
  const original = HTMLFormElement.prototype.submit as Patched;
  if (original.__hlGaCheckout) return () => {};

  const wrapped = function (this: HTMLFormElement) {
    try {
      if (isCheckoutForm(this)) trackBeginCheckout(getCart());
    } catch {
      /* never block checkout */
    }
    return original.call(this);
  } as Patched;
  wrapped.__hlGaCheckout = true;
  HTMLFormElement.prototype.submit = wrapped;

  // A real submit (button press / requestSubmit) does fire the event.
  const onSubmit = (e: Event) => {
    try {
      if (isCheckoutForm(e.target as HTMLFormElement)) trackBeginCheckout(getCart());
    } catch {
      /* never block checkout */
    }
  };
  document.addEventListener("submit", onSubmit, true);

  // Another tab changed the cart: JSCart reloads it without a save, so re-baseline
  // (after JSCart's own storage listener has run) instead of counting those as adds.
  const onStorage = () => setTimeout(() => primeCartTracking(getCart), 0);
  window.addEventListener("storage", onStorage);

  return () => {
    document.removeEventListener("submit", onSubmit, true);
    window.removeEventListener("storage", onStorage);
    if (HTMLFormElement.prototype.submit === wrapped) HTMLFormElement.prototype.submit = original;
  };
}
