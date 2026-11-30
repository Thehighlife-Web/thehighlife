"use client";

import { useEffect } from "react";
import HeaderClearance from "./HeaderClearance";

/**
 * Puts the shop's Filters (All Brands, the sort order, any admin-defined filter
 * groups) under a "FILTER BY" heading in the SIDEBAR, under "All Products", instead of at the top of the
 * product list — so changing them never means scrolling back up. Pairs with the
 * sidebar now scrolling on its own (globals.css, "Sidebar scrolls on its own").
 *
 * JSCart writes those dropdowns into its toolbar above the products, and it
 * rebuilds the whole shop (sidebar and toolbar) on every category click, filter
 * and sort. So after each rebuild this moves its own freshly made label and
 * <select>s into a box in the sidebar. They are JSCart's elements, untouched:
 * their inline onchange handlers (ProteusWidget.filterByBrand / sortBy / …) and
 * ids go with them, so filtering works exactly as before. The observer callback
 * runs before the browser paints, so they don't flash at the top first.
 *
 * Only while the sidebar is actually on screen. On phones (≤768px) JSCart turns
 * the sidebar into a pop-up behind its "More" button, and /deals hides it, so
 * there the dropdowns stay (or go back) where JSCart put them.
 *
 * Also keeps the sidebar's own scroll position across those rebuilds; otherwise
 * every category click would throw a long list back to the top.
 *
 * Website only (not the kiosk, whose sidebar is a drawer). No requests.
 */
const BOX = "hl-side-filters";

/** Sidebar scroll position, carried across JSCart's rebuilds. */
let sideScroll = 0;
/** Scroll events until this time are our own restore, not the shopper's. */
let restoringUntil = 0;

/** What the small heading over the dropdowns says (JSCart's says "Filters"). */
const LABEL = "Filter By";

function place(shop: HTMLElement): void {
  // Rename JSCart's "Filters" heading, wherever it is (sidebar, or the toolbar on
  // phones). Only on a real change, so the observer settles.
  for (const label of Array.from(shop.querySelectorAll(".proteus-filters-label"))) {
    if (label.textContent !== LABEL) label.textContent = LABEL;
  }

  const sidebar = shop.querySelector<HTMLElement>("#proteus-sidebar");
  const toolbar = shop.querySelector<HTMLElement>(".proteus-toolbar");
  const sideShown =
    !!sidebar &&
    window.matchMedia("(min-width: 769px)").matches &&
    getComputedStyle(sidebar).display !== "none";

  if (sideShown && sidebar) {
    // Fresh dropdowns sit loose in the toolbar after a rebuild.
    const loose = toolbar
      ? Array.from(toolbar.querySelectorAll(":scope > .proteus-filters-label, :scope > .proteus-filter-select"))
      : [];
    if (loose.length) {
      let box = sidebar.querySelector<HTMLElement>(`.${BOX}`);
      if (!box) {
        box = document.createElement("div");
        box.className = BOX;
        // Under All Products, above the line and the categories.
        const allProducts = sidebar.querySelector(".proteus-nav-allproducts");
        if (allProducts) allProducts.after(box);
        else sidebar.prepend(box);
      }
      box.replaceChildren(...loose);
    }
    // A rebuilt sidebar starts at the top; put it back where the shopper was.
    // JSCart can draw a view more than once in quick succession, and a restore
    // that lands while the list is still short gets clamped. So: ignore the scroll
    // events our own restore causes (they'd overwrite the shopper's position with
    // the clamped one), and set it again after layout.
    if (sidebar.dataset.hlScrolled !== "1") {
      sidebar.dataset.hlScrolled = "1";
      if (sideScroll > 0) {
        const want = sideScroll;
        restoringUntil = performance.now() + 500;
        sidebar.scrollTop = want;
        requestAnimationFrame(() => {
          if (sidebar.isConnected) sidebar.scrollTop = want;
        });
      }
    }
    return;
  }

  // Sidebar not on screen: anything we moved goes back before the product count.
  const box = sidebar?.querySelector<HTMLElement>(`.${BOX}`);
  if (box && toolbar && box.children.length) {
    const count = toolbar.querySelector(":scope > .proteus-product-count");
    for (const el of Array.from(box.children)) toolbar.insertBefore(el, count);
    box.remove();
  }
}

export default function SidebarFilters() {
  useEffect(() => {
    const shop = document.getElementById("proteus_shop");
    if (!shop) return;

    place(shop);
    // Synchronous on purpose (no requestAnimationFrame): mutation callbacks run
    // before paint, so the dropdowns never show at the top first. Our own moves
    // trigger one more pass, which finds nothing loose and stops.
    const observer = new MutationObserver(() => place(shop));
    observer.observe(shop, { childList: true, subtree: true });

    const onScroll = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (t?.id === "proteus-sidebar" && performance.now() > restoringUntil) sideScroll = t.scrollTop;
    };
    document.addEventListener("scroll", onScroll, true); // scroll doesn't bubble; capture it

    const onResize = () => place(shop);
    window.addEventListener("resize", onResize);

    // ── Phones: opening a category's list must not close the "More" panel ──
    // On phones the sidebar is JSCart's full-screen "More" panel (.mobile-open).
    // Its ▸ toggle calls ProteusWidget.toggleCategory, which redraws the WHOLE shop
    // — and the redrawn sidebar comes back without .mobile-open, so the panel shut
    // every time someone opened a category's subcategories. Choosing a category
    // (filterByCategory) closes it on purpose, and still does. So wrap
    // toggleCategory: if the panel was open, reopen the redrawn one at the same
    // scroll position. The toggle's inline onclick looks ProteusWidget up by name at
    // click time, so it picks this up. The widget may load after us; keep trying.
    type Widget = { toggleCategory?: ((id: number | string) => unknown) & { __hlKeepsOpen?: true } };
    let restoreToggle: (() => void) | null = null;
    const wrapToggle = () => {
      const widget = window.ProteusWidget as Widget | undefined;
      const original = widget?.toggleCategory;
      if (!widget || !original) return false;
      if (original.__hlKeepsOpen) return true;
      const wrapped = Object.assign(
        (id: number | string) => {
          const before = document.getElementById("proteus-sidebar");
          const wasOpen = !!before?.classList.contains("mobile-open");
          const scroll = before?.scrollTop ?? 0;
          const result = original.call(widget, id);
          if (wasOpen) {
            const after = document.getElementById("proteus-sidebar");
            if (after && !after.classList.contains("mobile-open")) {
              after.classList.add("mobile-open");
              document.body.style.overflow = "hidden"; // what JSCart sets while it's open
              after.scrollTop = scroll;
            }
          }
          return result;
        },
        { __hlKeepsOpen: true as const },
      );
      widget.toggleCategory = wrapped;
      restoreToggle = () => {
        if (widget.toggleCategory === wrapped) widget.toggleCategory = original;
      };
      return true;
    };
    let tries = 0;
    const timer = setInterval(() => {
      if (wrapToggle() || tries++ > 80) clearInterval(timer);
    }, 150);

    return () => {
      observer.disconnect();
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
      clearInterval(timer);
      restoreToggle?.();
    };
  }, []);

  // Measures the fixed header (--hl-header) so the sticky sidebar sits just below it.
  return <HeaderClearance />;
}
