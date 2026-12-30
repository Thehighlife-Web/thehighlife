"use client";

import { useEffect } from "react";
import HeaderClearance from "./HeaderClearance";
import { activeFacetCount, applyFacetDraft, clearFacets, paintFacets } from "./MenuFacets";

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
 * On the kiosk the sidebar is always a drawer behind "More" (JSCart's
 * collapseCategories, html.proteus-collapse-nav), so the kiosk gets the phone
 * treatment below at every width. No requests.
 *
 * The strain type and cannabinoid buttons are drawn by MenuFacets.tsx into the same
 * two places; place() calls it last, so both land in one pass.
 */
const BOX = "hl-side-filters";

/** Sidebar scroll position, carried across JSCart's rebuilds. */
let sideScroll = 0;
/** Scroll events until this time are our own restore, not the shopper's. */
let restoringUntil = 0;

/** What the small heading over the dropdowns says (JSCart's says "Filters"). */
const LABEL = "Filter By";

// ── Phones (≤768px): the "Sort by ▾ … Filters" row and the Filters panel ───────
// The layout other dispensary menus use on phones: category chips, subcategory
// chips, then ONE row — "Sort by ▾" on the left, "Filters (n)" on the right — and
// Filters opens a full-screen panel. JSCart already has the panel: its "More"
// button opens the sidebar full-screen (#proteus-sidebar.mobile-open). So on
// phones: the sort dropdown stays in the toolbar with a "Sort by" label, the brand
// dropdown moves to the top of that panel under a title and a Show results /
// Clear all bar, and "More" becomes "Filters" with a count of active filters.
// Picking a brand applies at once — JSCart refetches and redraws, which closes
// the panel on the results.
const PHONE_BOX = "hl-phone-filters";
const SORT_LABEL = "hl-sort-label";
/** On a toolbar we moved down above the products (phones). */
const MOVED = "data-hl-moved";

type FilterWidget = {
  getFilters?: () => { brand?: string | number; websiteFilters?: unknown[] };
  filterByBrand?: (id: string) => unknown;
  toggleMobileFilters?: () => void;
};
const filterWidget = () => window.ProteusWidget as FilterWidget | undefined;

/** The sidebar is a pop-up drawer behind "More": phones, and the kiosk at any
 *  width (JSCart's collapseCategories). */
const drawerMode = () =>
  window.matchMedia("(max-width: 768px)").matches ||
  document.documentElement.classList.contains("proteus-collapse-nav");

function activeFilterCount(): number {
  const f = filterWidget()?.getFilters?.();
  if (!f) return 0;
  return (f.brand ? 1 : 0) + (Array.isArray(f.websiteFilters) ? f.websiteFilters.length : 0) + activeFacetCount();
}

function buildPhoneBox(): HTMLElement {
  const box = document.createElement("div");
  box.className = PHONE_BOX;

  const title = document.createElement("div");
  title.className = "hl-pf-title";
  title.textContent = "Filters";

  const actions = document.createElement("div");
  actions.className = "hl-pf-actions";
  const apply = document.createElement("button");
  apply.type = "button";
  apply.className = "hl-pf-apply";
  apply.textContent = "Show results";
  apply.addEventListener("click", () => {
    if (!applyFacetDraft()) filterWidget()?.toggleMobileFilters?.();
  });
  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "hl-pf-clear";
  clear.textContent = "Clear all";
  clear.addEventListener("click", () => {
    const w = filterWidget();
    if (clearFacets()) return; // takes the brand with it
    if (w?.getFilters?.()?.brand) {
      document.body.style.overflow = ""; // the redraw closes the panel; JSCart doesn't unlock the page
      w.filterByBrand?.("");
    } else {
      w?.toggleMobileFilters?.();
    }
  });
  actions.append(apply, clear);

  const section = document.createElement("div");
  section.className = "hl-pf-section";
  const heading = document.createElement("div");
  heading.className = "hl-pf-heading";
  heading.textContent = "Brand";
  const fields = document.createElement("div");
  fields.className = "hl-pf-fields";
  section.append(heading, fields);

  box.append(title, actions, section);
  return box;
}

// A <select> is as wide as its LONGEST option ("Weight: High to Low"), so with
// "Name A-Z" showing, its ▾ sat far off to the right. Size it to the option that
// is showing instead, so the ▾ sits right after the words.
let measureCtx: CanvasRenderingContext2D | null | undefined;
function fitSort(sort: HTMLSelectElement): void {
  const text = sort.options[sort.selectedIndex]?.text ?? "";
  if (measureCtx === undefined) measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx || !text) return;
  const cs = getComputedStyle(sort);
  measureCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  const width = `${Math.ceil(measureCtx.measureText(text).width + pad + 4)}px`;
  // !important: the toolbar CSS sets width:auto!important. Write only on a change.
  if (sort.style.getPropertyValue("width") !== width) sort.style.setProperty("width", width, "important");
}

function placePhone(sidebar: HTMLElement, toolbar: HTMLElement): void {
  // Anything a desktop pass put in the sidebar comes back first.
  const desktopBox = sidebar.querySelector<HTMLElement>(`.${BOX}`);
  if (desktopBox) {
    const count = toolbar.querySelector(":scope > .proteus-product-count");
    for (const el of Array.from(desktopBox.children)) toolbar.insertBefore(el, count);
    desktopBox.remove();
  }

  // Brand (and any admin filter groups) + the label → the panel. Sort stays.
  const loose = Array.from(
    toolbar.querySelectorAll(":scope > .proteus-filters-label, :scope > .proteus-filter-select:not(#proteus-sort)"),
  );
  let box = sidebar.querySelector<HTMLElement>(`.${PHONE_BOX}`);
  if (loose.length) {
    if (!box) {
      box = buildPhoneBox();
      const close = sidebar.querySelector(":scope > .proteus-mobile-filter-close");
      if (close) close.after(box);
      else sidebar.prepend(box);
    }
    box.querySelector(".hl-pf-fields")?.replaceChildren(...loose);
  }

  // "Sort by" label in front of the sort dropdown.
  const sort = toolbar.querySelector<HTMLSelectElement>(":scope > #proteus-sort");
  if (sort && !(sort.previousElementSibling?.classList.contains(SORT_LABEL))) {
    toolbar.querySelector(`:scope > .${SORT_LABEL}`)?.remove();
    const label = document.createElement("label");
    label.className = SORT_LABEL;
    label.htmlFor = "proteus-sort";
    label.textContent = "Sort by";
    sort.before(label);
  }
  if (sort) fitSort(sort);

  // The whole toolbar (category chips, Sort by / Filters, product count) sits
  // right above the products: after Today's Deals and Recently Viewed, before the
  // category heading. JSCart draws it at the top of .proteus-main, above both.
  const main = toolbar.parentElement;
  if (main?.classList.contains("proteus-main")) {
    const above = main.querySelectorAll(":scope > .proteus-deals-section, :scope > .proteus-recent-section");
    const anchor = above[above.length - 1];
    if (anchor && toolbar.previousElementSibling !== anchor) {
      anchor.after(toolbar);
      toolbar.setAttribute(MOVED, "");
    }
  }

  // "More" → "Filters", with a count badge. Writes only on a real change.
  const btn = toolbar.querySelector<HTMLElement>(":scope > .proteus-mobile-filter-btn");
  if (btn) {
    const text = Array.from(btn.childNodes).find(
      (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "",
    );
    if (text && text.textContent?.trim() !== "Filters") text.textContent = " Filters ";
    const n = activeFilterCount();
    let badge = btn.querySelector<HTMLElement>(".hl-filter-count");
    if (n > 0) {
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "hl-filter-count";
        btn.append(badge);
      }
      if (badge.textContent !== String(n)) badge.textContent = String(n);
    } else if (badge) {
      badge.remove();
    }
  }
}

// ── Category list: the name opens the dropdown; "View all …" is inside it ──────
// JSCart's list does two things depending on where you tap a row: the NAME jumps
// to that category's products, only the small chevron opens its subcategories.
// Customers tap the name expecting the dropdown. So (website at every screen
// size, and the kiosk's Filters drawer):
// tapping a category that HAS subcategories opens/closes it (onTreeClick in the
// component below), and every open dropdown starts with a "View all …" row that
// shows the whole category. Categories without subcategories still open on tap.
const VIEW_ALL = "hl-tree-viewall";

function viewAllRows(shop: HTMLElement): void {
  for (const row of Array.from(shop.querySelectorAll<HTMLElement>(".proteus-tree-item.has-children"))) {
    const id = row.dataset.id ?? "";
    const next = row.nextElementSibling as HTMLElement | null;
    const ours = next?.classList.contains(VIEW_ALL) ? next : null;
    const open = !!row.querySelector(":scope > .proteus-tree-toggle.expanded");
    if (!open || !id) {
      ours?.remove();
      continue;
    }

    // The selected category shows as selected on its View-all row, not on the
    // open parent (whose own tint already marks the open group).
    const selected = row.classList.contains("active") || ours?.classList.contains("active") === true;
    if (row.classList.contains("active")) row.classList.remove("active");

    if (ours && ours.dataset.for === id) {
      if (ours.classList.contains("active") !== selected) ours.classList.toggle("active", selected);
      continue;
    }
    ours?.remove();

    const level = Number(row.className.match(/\blevel-(\d+)\b/)?.[1] ?? 0);
    const name = (row.querySelector(".proteus-tree-label")?.textContent ?? "").trim().replace(/^all\s+/i, "");
    const count = row.querySelector(".proteus-tree-count")?.textContent ?? "";

    const item = document.createElement("div");
    item.className = `proteus-tree-item level-${level + 1} ${VIEW_ALL}${selected ? " active" : ""}`;
    item.dataset.for = id;
    item.setAttribute("role", "button");
    const label = document.createElement("span");
    label.className = "proteus-tree-label";
    label.textContent = `View all ${name}`;
    item.append(label);
    if (count) {
      const pill = document.createElement("span");
      pill.className = "proteus-tree-count";
      pill.textContent = count;
      item.append(pill);
    }
    item.addEventListener("click", (e) => {
      e.stopPropagation();
      (window.ProteusWidget as { filterByCategory?: (id: string) => unknown } | undefined)?.filterByCategory?.(id);
    });
    row.after(item);
  }
}

function place(shop: HTMLElement): void {
  arrange(shop);
  paintFacets(shop, drawerMode());
}

function arrange(shop: HTMLElement): void {
  // Rename JSCart's "Filters" heading, wherever it is (sidebar, or the toolbar on
  // phones). Only on a real change, so the observer settles.
  for (const label of Array.from(shop.querySelectorAll(".proteus-filters-label"))) {
    if (label.textContent !== LABEL) label.textContent = LABEL;
  }

  viewAllRows(shop);

  const sidebar = shop.querySelector<HTMLElement>("#proteus-sidebar");
  const toolbar = shop.querySelector<HTMLElement>(".proteus-toolbar");
  // The open kiosk drawer is on screen but is not a sidebar.
  const sideShown =
    !!sidebar &&
    !drawerMode() &&
    getComputedStyle(sidebar).display !== "none";
  const phoneBox = sidebar?.querySelector<HTMLElement>(`.${PHONE_BOX}`) ?? null;

  // ── Phones and the kiosk: Sort by stays in the toolbar; Brand goes into the
  // Filters panel ──
  if (!sideShown && sidebar && toolbar && drawerMode()) {
    placePhone(sidebar, toolbar);
    return;
  }
  // Not on a phone any more (e.g. rotated / resized): take the Filters-panel
  // pieces back out so the desktop or fallback branch below finds them.
  if (phoneBox && toolbar) {
    const count = toolbar.querySelector(":scope > .proteus-product-count");
    for (const el of Array.from(phoneBox.querySelectorAll(".proteus-filters-label, .proteus-filter-select"))) {
      toolbar.insertBefore(el, count);
    }
    phoneBox.remove();
  }
  toolbar?.querySelector(`:scope > .${SORT_LABEL}`)?.remove();
  // The phone width (fitSort) would squeeze the full-width sidebar dropdown.
  const sortSel = shop.querySelector<HTMLElement>("#proteus-sort");
  if (sortSel?.style.getPropertyValue("width")) sortSel.style.removeProperty("width");
  // …and the toolbar goes back to the top, where JSCart puts it.
  if (toolbar?.hasAttribute(MOVED)) {
    toolbar.removeAttribute(MOVED);
    if (toolbar.parentElement?.firstElementChild !== toolbar) toolbar.parentElement?.prepend(toolbar);
  }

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

    // Phones: choosing a brand in the Filters panel makes JSCart refetch and redraw,
    // which drops the open panel — but JSCart only unlocks page scrolling when the
    // panel is closed by its own button, so the page would stay frozen in place.
    // Capture phase: runs before the dropdown's own onchange.
    // Also: a new sort choice re-fits the dropdown at once, before JSCart redraws.
    const onChange = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.(`.${PHONE_BOX}`)) document.body.style.overflow = "";
      if (target?.id === "proteus-sort" && drawerMode()) fitSort(target as HTMLSelectElement);
    };
    document.addEventListener("change", onChange, true);

    // Category list: tapping the NAME of a category that has subcategories opens
    // or closes it instead of jumping to its products (see viewAllRows). Capture
    // phase, so it runs before the row's own inline onclick and can stop it. The
    // chevron keeps its own handler; our View-all rows aren't .has-children.
    const onTreeClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      const row = target?.closest?.<HTMLElement>("#proteus_shop .proteus-tree-item.has-children");
      if (!row || target?.closest(".proteus-tree-toggle")) return;
      const id = row.dataset.id;
      const widget = window.ProteusWidget as { toggleCategory?: (id: number | string) => unknown } | undefined;
      if (!id || !widget?.toggleCategory) return;
      e.stopPropagation();
      e.preventDefault();
      widget.toggleCategory(id);
    };
    document.addEventListener("click", onTreeClick, true);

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
              // Put our Filters box and the View-all rows back BEFORE restoring
              // the scroll. Left to the observer (which runs after this), they'd
              // go in above the list after the scroll was set and shove it down
              // by the box's height — the panel visibly jumped on every tap.
              place(shop);
              // hl-reopened: no slide-up animation replay (globals.css) — this is
              // the same panel staying open, not the panel opening.
              after.classList.add("hl-reopened", "mobile-open");
              document.body.style.overflow = "hidden"; // what JSCart sets while it's open
              after.scrollTop = scroll;
              requestAnimationFrame(() => {
                if (after.isConnected && Math.abs(after.scrollTop - scroll) > 1) after.scrollTop = scroll;
              });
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
      document.removeEventListener("change", onChange, true);
      document.removeEventListener("click", onTreeClick, true);
      clearInterval(timer);
      restoreToggle?.();
    };
  }, []);

  // Measures the fixed header (--hl-header) so the sticky sidebar sits just below it.
  return <HeaderClearance />;
}
