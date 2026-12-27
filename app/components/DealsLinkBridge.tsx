"use client";

import { useEffect, useRef, useState } from "react";
import type { ShopDeal } from "@/lib/deals";
import styles from "../deals/deals.module.css";

// Proteus uses the numeric coupon ID, not its display slug, for menu filters.
function couponId(card: HTMLElement) {
  return card.getAttribute("onclick")?.match(/_filterByCoupon\(\s*(\d+)\s*\)/)?.[1];
}

function searchable(text: string) {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/\bbuy\s*(?:1|one)\s*get\s*(?:1|one)\b/g, "$& bogo")
    .replace(/[^a-z0-9%]+/g, " ").trim();
}

// Reuse the widget's own loaded deal metadata. Image-only cards also have an
// alt label in the markup, including while the widget is still starting up.
function dealIndex() {
  const index = new Map<string, ShopDeal>();
  try {
    const deals: ShopDeal[] = window.ProteusWidget?.getDeals?.() ?? [];
    for (const deal of deals) index.set(String(deal.id), deal);
  } catch {
    // A widget redraw can briefly leave getDeals unavailable.
  }
  return index;
}

/** Search and keyboard support for the grid of native coupon cards on /deals. */
export default function DealsLinkBridge() {
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const shop = input.current?.closest(".deals-only")?.querySelector("#proteus_shop");
    if (!shop) return;

    const terms = searchable(query).split(" ").filter(Boolean);
    let frame = 0;
    const update = () => {
      const cards = shop.querySelectorAll<HTMLElement>(".proteus-deal-card");
      const index = dealIndex();
      let found = 0;
      for (const card of cards) {
        const id = couponId(card);
        const deal = id ? index.get(id) : undefined;
        const alt = card.querySelector("img")?.alt;
        const label = deal?.name || alt || deal?.message || card.textContent?.trim();
        const text = searchable([label, deal?.displayText, deal?.message, alt, card.textContent].join(" "));
        const match = terms.every((term) => text.includes(term));
        card.toggleAttribute("data-hl-excluded", !match);
        if (match) found++;
        if (id && label && !card.matches("a,button")) {
          card.setAttribute("role", "link");
          card.tabIndex = 0;
          card.setAttribute("aria-label", label);
        }
      }
      if (cards.length) {
        setStatus(found ? `${found} ${found === 1 ? "deal" : "deals"}` : "No deals match. Try another search.");
      } else {
        // Avoid a false empty state while the widget is mounting.
        const loaded = shop.querySelector(".proteus-deals-carousel, .proteus-products-grid .proteus-product-card:not(.proteus-skeleton-card)");
        setStatus(loaded && !index.size ? "No deals available right now." : "");
      }
    };

    // JSCart replaces its children on redraw. Observe its subtree only, leaving
    // the filter and our own attribute changes outside the observer's scope.
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const observer = new MutationObserver(schedule);
    observer.observe(shop, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ["alt", "onclick"],
    });
    schedule();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [query]);

  useEffect(() => {
    const shop = input.current?.closest(".deals-only")?.querySelector<HTMLElement>("#proteus_shop");
    if (!shop) return;
    const openDeal = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && event.key !== "Enter") return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const card = target.closest<HTMLElement>(".proteus-deal-card");
      if (!card || card.hasAttribute("data-hl-excluded")) return;
      const id = couponId(card);
      if (!id) return;
      // The native click would filter the hidden products on this page.
      event.preventDefault();
      event.stopImmediatePropagation();
      window.location.href = `/menu#view=products&coupon=${id}`;
    };
    shop.addEventListener("click", openDeal, true);
    shop.addEventListener("keydown", openDeal, true);
    return () => {
      shop.removeEventListener("click", openDeal, true);
      shop.removeEventListener("keydown", openDeal, true);
    };
  }, []);

  return (
    <div className={styles.filters} role="search" aria-label="Weekly deals">
      <div className={styles.field}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="7" />
          <path d="M16 16 21 21" strokeLinecap="round" />
        </svg>
        <input
          ref={input}
          type="search"
          aria-label="Search deals by brand or offer"
          aria-controls="proteus_shop"
          placeholder="Search by brand or offer"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && (
          <button type="button" onClick={() => { setQuery(""); input.current?.focus(); }}>Clear</button>
        )}
      </div>
      <span role="status" aria-atomic="true">{status}</span>
    </div>
  );
}
