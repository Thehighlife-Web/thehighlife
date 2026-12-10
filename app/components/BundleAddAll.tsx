"use client";

import { useEffect } from "react";
import { openCart } from "@/lib/cart";
import { BUNDLE_NOTE, bundleSize, isBundleName, quietToasts, resultText } from "@/lib/bundle-rules";

/**
 * "Add whole bundle to cart" on a bundle deal's own page — what opens when a
 * customer taps the deal (website and kiosk). One tap instead of an Add on
 * every card. What counts as a bundle: lib/bundle-rules.ts.
 *
 * The button sits right under the deal's heading, above its products. A tap
 * clicks each card's own Add button (quantity 1), so JSCart adds every item
 * exactly as if the customer had tapped them: its own id, name and price, its
 * stock check, its "Added!" on each card, its tracking and our GA add-to-cart.
 * Nothing about the products or prices lives here. If a card has no Add button
 * (sold out, or a product with sizes) the bundle can't go in whole, so the
 * button is disabled and says so.
 *
 * JSCart redraws the shop on every filter, sort and view change, so an observer
 * puts the button back (and takes it away when the view isn't a bundle).
 * The deal comes from ProteusWidget.getFilters()/getDeals(), which JSCart has
 * already loaded: no requests.
 */
const BAR = "hl-bundle-bar";

type Deal = { id?: number | string; name?: string; message?: string };
type Widget = {
  getFilters?: () => { coupon?: string | number };
  getDeals?: () => Deal[];
  getCartCount?: () => number;
};
const widget = () => window.ProteusWidget as Widget | undefined;

type Item = { card: HTMLElement; add: HTMLButtonElement | null };
type View = { coupon: string; heading: HTMLElement; items: Item[]; ok: boolean };

/** The heading right above the product grid (our bar may sit between them). */
function gridHeading(grid: HTMLElement): HTMLElement | null {
  let el = grid.previousElementSibling;
  for (let i = 0; el && i < 4; i++, el = el.previousElementSibling) {
    if (el.classList.contains("proteus-featured-header")) return el as HTMLElement;
    if (el.matches(".proteus-toolbar, .proteus-deals-section, .proteus-recent-section")) return null;
  }
  return null;
}

/** The card's own Add button, if it has one that works. */
function addButton(card: HTMLElement): HTMLButtonElement | null {
  const btn =
    card.querySelector<HTMLButtonElement>(".proteus-card-quickadd .proteus-add-btn") ??
    card.querySelector<HTMLButtonElement>(":scope > .proteus-add-btn:not(.proteus-view-options-btn)");
  return btn && !btn.disabled ? btn : null;
}

/** The bundle deal being shown, or null when this isn't one. */
function bundleView(shop: HTMLElement): View | null {
  const coupon = String(widget()?.getFilters?.()?.coupon ?? "");
  if (!coupon) return null;
  const grid = shop.querySelector<HTMLElement>(".proteus-products-grid");
  const heading = grid && gridHeading(grid);
  if (!grid || !heading) return null;
  const deal = (widget()?.getDeals?.() ?? []).find((d) => String(d.id) === coupon);
  // The heading is the deal's own text; it's there even before getDeals() is.
  if (!isBundleName(deal?.name, deal?.message, heading.textContent)) return null;
  const cards = Array.from(
    grid.querySelectorAll<HTMLElement>(":scope > .proteus-product-card:not(.proteus-skeleton-card)"),
  );
  if (!bundleSize(cards.length)) return null;
  const items = cards.map((card) => ({ card, add: addButton(card) }));
  return { coupon, heading, items, ok: items.every((i) => i.add) };
}

const CART_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h3l2.4 11.2a1.6 1.6 0 0 0 1.6 1.3h8.3a1.6 1.6 0 0 0 1.6-1.2L21.5 8H6.6"/></svg>';

function build(view: View): HTMLElement {
  const n = view.items.length;
  const bar = document.createElement("div");
  bar.className = BAR;
  bar.dataset.coupon = view.coupon;
  bar.dataset.count = String(n);
  bar.dataset.ok = String(view.ok);
  // Static markup; the count is a number.
  bar.innerHTML =
    `<button type="button" class="hl-bundle-btn"${view.ok ? "" : " disabled"}>${CART_ICON}` +
    `<span>Add whole bundle to cart</span><span class="hl-bundle-n">(${n})</span></button>` +
    '<p class="hl-bundle-note"></p>' +
    '<div class="hl-bundle-result" role="status" hidden><span class="hl-bundle-msg"></span>' +
    '<button type="button" class="hl-bundle-viewcart">View cart</button></div>';
  bar.querySelector(".hl-bundle-note")!.textContent = view.ok
    ? BUNDLE_NOTE
    : "Some items in this bundle are unavailable right now.";
  return bar;
}

function place(shop: HTMLElement): void {
  const existing = shop.querySelector<HTMLElement>(`.${BAR}`);
  const view = bundleView(shop);
  if (!view) {
    existing?.remove();
    return;
  }
  // Already right: leave it (keeps a result message, and stops the observer looping).
  if (
    existing &&
    existing.previousElementSibling === view.heading &&
    existing.dataset.coupon === view.coupon &&
    existing.dataset.count === String(view.items.length) &&
    existing.dataset.ok === String(view.ok)
  ) {
    return;
  }
  existing?.remove();
  view.heading.after(build(view));
}

function addAll(shop: HTMLElement, bar: HTMLElement): void {
  const view = bundleView(shop);
  if (!view || !view.ok) return;
  const count = () => Number(widget()?.getCartCount?.());
  const before = count();
  quietToasts();
  for (const { card, add } of view.items) {
    const qty = card.querySelector<HTMLInputElement>(".proteus-card-quickadd .proteus-qty-input");
    if (qty) qty.value = "1";
    add!.click();
  }
  const after = count();
  const added = Number.isFinite(before) && Number.isFinite(after) ? after - before : view.items.length;
  const result = bar.querySelector<HTMLElement>(".hl-bundle-result");
  const msg = bar.querySelector(".hl-bundle-msg");
  if (result && msg) {
    msg.textContent = resultText(added, view.items.length);
    result.dataset.state = added >= view.items.length ? "done" : "partial";
    result.hidden = false;
  }
}

export default function BundleAddAll() {
  useEffect(() => {
    let observer: MutationObserver | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    const attach = () => {
      const shop = document.getElementById("proteus_shop");
      if (!shop) return false;
      place(shop);
      // Our own insert triggers one more pass, which finds the bar in place and stops.
      observer = new MutationObserver(() => place(shop));
      observer.observe(shop, { childList: true, subtree: true });
      return true;
    };
    if (!attach()) {
      let tries = 0;
      timer = setInterval(() => {
        if (attach() || tries++ > 80) {
          clearInterval(timer!);
          timer = null;
        }
      }, 150);
    }

    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      const bar = target?.closest?.<HTMLElement>(`.${BAR}`);
      if (!bar) return;
      if (target?.closest(".hl-bundle-viewcart")) {
        openCart();
        return;
      }
      const btn = target?.closest<HTMLButtonElement>(".hl-bundle-btn");
      const shop = document.getElementById("proteus_shop");
      if (btn && !btn.disabled && shop) addAll(shop, bar);
    };
    document.addEventListener("click", onClick);

    return () => {
      observer?.disconnect();
      if (timer) clearInterval(timer);
      document.removeEventListener("click", onClick);
      for (const el of Array.from(document.querySelectorAll(`.${BAR}`))) el.remove();
    };
  }, []);

  return null;
}
