"use client";

import { useEffect, useState } from "react";
import { shopCategories } from "@/data/site";
import { KIOSK_DEALS_EVENT } from "./KioskDealsPanel";

/**
 * The website's green category bar (CategoryBar), pinned along the top of the
 * kiosk. Same categories, same order (data/site.ts `shopCategories`).
 *
 * The kiosk must never navigate — leaving /kiosk drops it out of kiosk mode — so
 * these are buttons, not the website's links:
 *  - a category switches the shop in place (ProteusWidget.filterByCategory, the
 *    same call the Filters list makes; JSCart scrolls to the results itself);
 *  - "All Deals" opens the kiosk's own deals panel (KioskDealsPanel), as the
 *    "View All Deals" button does.
 *
 * The shop is JSCart's full-screen kiosk container; globals.css (".kiosk-catbar")
 * starts it just below this bar. Overlays (Filters drawer, pop-ups, cart bar,
 * deals panel, idle screen) all sit above it.
 *
 * The category being browsed is highlighted: the bar's own category, or the one
 * it sits under (e.g. Flower while in Flower > Ground Flower). No requests.
 */
type Cat = { id?: number | string; level?: number | string };
type Widget = {
  filterByCategory?: (id: string) => unknown;
  getFilters?: () => { category?: string | number };
  getCategories?: () => Cat[];
};
const widget = () => window.ProteusWidget as Widget | undefined;

const ITEMS = shopCategories.map((c) => ({
  label: c.label,
  cat: c.href.match(/[#&?]cat=(\d+)/)?.[1] ?? null,
  deals: c.href === "/deals",
}));
const BAR_IDS = new Set(ITEMS.map((i) => i.cat).filter((id): id is string => !!id));

/** The bar category to highlight: the current one, or its nearest ancestor on the bar. */
function activeCat(): string | null {
  const w = widget();
  const current = String(w?.getFilters?.()?.category ?? "");
  if (!current) return null;
  if (BAR_IDS.has(current)) return current;
  const cats = w?.getCategories?.() ?? [];
  const i = cats.findIndex((c) => String(c.id) === current);
  if (i < 0) return null;
  // The list is flat, in tree order: an ancestor is an earlier row at a lower level.
  let level = Number(cats[i].level ?? 0);
  for (let j = i - 1; j >= 0 && level > 0; j--) {
    const l = Number(cats[j].level ?? 0);
    if (l < level) {
      const id = String(cats[j].id);
      if (BAR_IDS.has(id)) return id;
      level = l;
    }
  }
  return null;
}

export default function KioskCategoryBar() {
  const [active, setActive] = useState<string | null>(null);

  // Follow the shop: JSCart redraws #proteus_shop on every category change.
  useEffect(() => {
    let observer: MutationObserver | null = null;
    const update = () => setActive((prev) => {
      const next = activeCat();
      return next === prev ? prev : next;
    });
    const attach = () => {
      const shop = document.getElementById("proteus_shop");
      if (!shop) return false;
      observer = new MutationObserver(update);
      observer.observe(shop, { childList: true });
      update();
      return true;
    };
    let tries = 0;
    const timer = attach() ? null : setInterval(() => {
      if (attach() || tries++ > 80) clearInterval(timer!);
    }, 150);
    return () => {
      observer?.disconnect();
      if (timer) clearInterval(timer);
    };
  }, []);

  return (
    <div className="catbar kiosk-catbar" role="navigation" aria-label="Shop by category">
      {ITEMS.map((item) => {
        const on = !!item.cat && item.cat === active;
        return (
          <button
            key={item.label}
            type="button"
            className={[item.deals ? "catbar-deals" : "", on ? "is-active" : ""].filter(Boolean).join(" ") || undefined}
            aria-current={on ? "true" : undefined}
            onClick={() => {
              if (item.deals) {
                window.dispatchEvent(new CustomEvent(KIOSK_DEALS_EVENT));
                return;
              }
              if (item.cat) {
                setActive(item.cat);
                widget()?.filterByCategory?.(item.cat);
              }
            }}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
