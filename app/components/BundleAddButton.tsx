"use client";

import { useEffect, useState } from "react";
import { openCart } from "@/lib/cart";
import { BUNDLE_NOTE, quietToasts, resultText } from "@/lib/bundle-rules";

/**
 * The Deals page bundle tile's button: one tap adds every item of the bundle.
 *
 * Each item goes in through JSCart's own ProteusWidget.add(id, name, price) —
 * its stock check, its tracking, our GA add-to-cart — at the price its own Add
 * button uses. Its per-item toasts are hidden while they go in (quietToasts);
 * the result line below says what happened, checked against the cart count.
 * The button waits for the shop widget, which loads with the deals below.
 */
type Item = { id: number; name: string; price: number };
type Widget = {
  add?: (id: number, name: string, price: number, pricetype?: number) => unknown;
  getCartCount?: () => number;
};
const widget = () => window.ProteusWidget as Widget | undefined;

export default function BundleAddButton({ items, soldOut }: { items: Item[]; soldOut: boolean }) {
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState<{ added: number } | null>(null);

  // Checked on a 200ms timer, never synchronously in the effect body (React's
  // lint rule against cascading renders). The widget is usually there by the
  // first tick anyway.
  useEffect(() => {
    let tries = 0;
    const t = setInterval(() => {
      if (widget()?.add) {
        setReady(true);
        clearInterval(t);
      } else if (tries++ > 150) {
        clearInterval(t);
      }
    }, 200);
    return () => clearInterval(t);
  }, []);

  const addAll = () => {
    const w = widget();
    if (!w?.add) return;
    const count = () => Number(w.getCartCount?.());
    const before = count();
    quietToasts();
    for (const item of items) w.add(item.id, item.name, item.price, 1);
    const after = count();
    setResult({ added: Number.isFinite(before) && Number.isFinite(after) ? after - before : items.length });
  };

  const n = items.length;
  const done = result && result.added >= n;

  return (
    <div className="hl-bundle-bar">
      <button type="button" className="hl-bundle-btn" disabled={soldOut || !ready} onClick={addAll}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9" cy="20" r="1.4" />
          <circle cx="18" cy="20" r="1.4" />
          <path d="M2.5 3.5h3l2.4 11.2a1.6 1.6 0 0 0 1.6 1.3h8.3a1.6 1.6 0 0 0 1.6-1.2L21.5 8H6.6" />
        </svg>
        <span>{soldOut ? "Sold out" : "Add whole bundle to cart"}</span>
        {!soldOut && <span className="hl-bundle-n">({n})</span>}
      </button>
      <p className="hl-bundle-note">
        {soldOut ? "Some items in this bundle are sold out right now." : BUNDLE_NOTE}
      </p>
      {result && (
        <div className="hl-bundle-result" role="status" data-state={done ? "done" : "partial"}>
          <span className="hl-bundle-msg">{resultText(result.added, n)}</span>
          <button type="button" className="hl-bundle-viewcart" onClick={openCart}>
            View cart
          </button>
        </div>
      )}
    </div>
  );
}
