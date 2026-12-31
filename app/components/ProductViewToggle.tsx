"use client";

import { useEffect } from "react";
import { facetLabel, parseFacets } from "@/lib/facets";
import { TOP_SELLER_LIMIT } from "@/lib/topSellers";

/**
 * "Cards ⊞ ▾" / "List ☰" switch for the product list (/menu and the kiosk).
 *
 * JSCart has no list mode, so the list is pure CSS on its own card markup
 * (globals.css, "Cards / List view"), switched by `html.hl-view-list`. This puts
 * the switch at the right end of the heading row just above the product grid
 * ("FLOWER", "Results for …", a deal name …). JSCart rebuilds that heading on
 * every category, filter and sort, so an observer puts the switch back after
 * each redraw. Only where a grid follows the heading: the "All Products" landing
 * (sideways category rows), Today's Deals and Recently Viewed stay as cards.
 *
 * Website: starts on Cards; the choice is remembered on the device. Kiosk: List
 * is the standard view (store's call); a switch is kept in memory only, and
 * JSCart reloads the kiosk after each shopper, so each one starts on List.
 *
 * No requests: switching only changes the class.
 */
type View = "cards" | "list";

const KEY = "hl-product-view";
const LIST_CLASS = "hl-view-list";
const BOX = "hl-view";

/** The current view; survives JSCart's redraws (the switch itself doesn't). */
let current: View = "cards";

// Static markup only (no product data goes in here).
const ICON_CARDS =
  '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2.5" y="2.5" width="6" height="6" rx="1.3"/><rect x="11.5" y="2.5" width="6" height="6" rx="1.3"/><rect x="2.5" y="11.5" width="6" height="6" rx="1.3"/><rect x="11.5" y="11.5" width="6" height="6" rx="1.3"/></svg>';
const ICON_LIST =
  '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 5h14M3 10h14M3 15h14"/></svg>';
const CHEVRON =
  '<svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 1.5l5 5 5-5"/></svg>';

const NAMES: Record<View, string> = { cards: "Cards", list: "List" };

/** Make one switch show the current view. Writes only on a real change. */
function sync(box: Element): void {
  const label = box.querySelector(".hl-view-label");
  if (label && label.textContent !== NAMES[current]) label.textContent = NAMES[current];
  const icon = box.querySelector<HTMLElement>(".hl-view-icon");
  if (icon && icon.dataset.view !== current) {
    icon.dataset.view = current;
    icon.innerHTML = current === "list" ? ICON_LIST : ICON_CARDS;
  }
  for (const opt of Array.from(box.querySelectorAll<HTMLElement>(".hl-view-opt"))) {
    const on = String(opt.dataset.view === current);
    if (opt.getAttribute("aria-checked") !== on) opt.setAttribute("aria-checked", on);
  }
}

function build(): HTMLElement {
  const box = document.createElement("div");
  box.className = BOX;
  box.innerHTML =
    '<button type="button" class="hl-view-btn" aria-haspopup="menu" aria-expanded="false" title="Change how products are shown">' +
    `<span class="hl-view-label"></span><span class="hl-view-icon"></span><span class="hl-view-chev">${CHEVRON}</span>` +
    "</button>" +
    '<div class="hl-view-menu" role="menu" aria-label="Show products as" hidden>' +
    `<button type="button" class="hl-view-opt" role="menuitemradio" data-view="list"><span>List</span>${ICON_LIST}</button>` +
    `<button type="button" class="hl-view-opt" role="menuitemradio" data-view="cards"><span>Cards</span>${ICON_CARDS}</button>` +
    "</div>";
  sync(box);
  return box;
}

/** The heading row right above the product grid, if there is a grid. */
function gridHeading(shop: HTMLElement): HTMLElement | null {
  const grid = shop.querySelector<HTMLElement>(".proteus-products-grid");
  let el = grid?.previousElementSibling ?? null;
  // The A–Z bar (and the odd extra) can sit between the heading and the grid.
  for (let i = 0; el && i < 3; i++, el = el.previousElementSibling) {
    if (el.classList.contains("proteus-featured-header")) return el as HTMLElement;
    if (el.matches(".proteus-toolbar, .proteus-deals-section, .proteus-recent-section")) return null;
  }
  return null;
}

function place(shop: HTMLElement): void {
  const heading = gridHeading(shop);
  if (!heading || heading.querySelector(`:scope > .${BOX}`)) return;
  // The widget leaves the title blank for its flat, all-category grid.
  const title = heading.querySelector(".proteus-category-heading");
  const filters = window.ProteusWidget?.getFilters?.();
  if (title && !title.textContent?.trim() && filters?.category === "0") {
    const ranked = filters.sortby === "popular" && !filters.brand && !filters.strain &&
      !filters.websiteFilters?.length && !filters.search && !filters.startswith &&
      !filters.coupon && !filters.onsale && !filters.whatsnew;
    const count = ranked ? Number(shop.dataset.hlTopSellers) : 0;
    const picked = parseFacets(filters.strain); // "Sativa": see MenuFacets
    const label = picked ? facetLabel(picked) : count === TOP_SELLER_LIMIT ? "Top 10 sellers" : count > 0 ? "Top sellers" : "Featured products";
    title.append(document.createTextNode(label));
  }
  const box = build();
  const clear = heading.querySelector(":scope > .proteus-clear-filters");
  if (clear) clear.before(box);
  else heading.append(box);
}

function closeMenus(except?: Element | null): void {
  for (const box of Array.from(document.querySelectorAll(`.${BOX}`))) {
    if (box === except) continue;
    const menu = box.querySelector<HTMLElement>(".hl-view-menu");
    if (menu && !menu.hidden) {
      menu.hidden = true;
      box.querySelector(".hl-view-btn")?.setAttribute("aria-expanded", "false");
    }
  }
}

export default function ProductViewToggle({ kiosk = false }: { kiosk?: boolean }) {
  useEffect(() => {
    const shop = document.getElementById("proteus_shop");
    if (!shop) return;
    const root = document.documentElement;

    current = kiosk ? "list" : "cards";
    if (!kiosk) {
      try {
        if (localStorage.getItem(KEY) === "list") current = "list";
      } catch {
        /* storage blocked: start on Cards */
      }
    }
    root.classList.toggle(LIST_CLASS, current === "list");

    const setView = (view: View) => {
      current = view;
      root.classList.toggle(LIST_CLASS, view === "list");
      if (!kiosk) {
        try {
          localStorage.setItem(KEY, view);
        } catch {
          /* not remembered; still switches */
        }
      }
      for (const box of Array.from(document.querySelectorAll(`.${BOX}`))) sync(box);
    };

    place(shop);
    // Our own insert triggers one more pass, which finds the switch and stops.
    const observer = new MutationObserver(() => place(shop));
    observer.observe(shop, { childList: true, subtree: true });

    // Document-level, so they keep working on the switch JSCart's redraws recreate.
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      const opt = target?.closest?.<HTMLElement>(`.${BOX} .hl-view-opt`);
      if (opt) {
        const view = opt.dataset.view === "list" ? "list" : "cards";
        closeMenus();
        if (view !== current) setView(view);
        return;
      }
      const btn = target?.closest?.<HTMLElement>(`.${BOX} .hl-view-btn`);
      if (btn) {
        const box = btn.parentElement;
        const menu = box?.querySelector<HTMLElement>(".hl-view-menu");
        closeMenus(box);
        if (menu) {
          menu.hidden = !menu.hidden;
          btn.setAttribute("aria-expanded", String(!menu.hidden));
          if (!menu.hidden) menu.querySelector<HTMLElement>('.hl-view-opt[aria-checked="true"]')?.focus();
        }
        return;
      }
      if (!target?.closest?.(".hl-view-menu")) closeMenus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const open = document.querySelector<HTMLElement>(`.${BOX} .hl-view-menu:not([hidden])`);
      if (!open) return;
      closeMenus();
      open.parentElement?.querySelector<HTMLElement>(".hl-view-btn")?.focus();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);

    return () => {
      observer.disconnect();
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      root.classList.remove(LIST_CLASS);
      for (const box of Array.from(document.querySelectorAll(`.${BOX}`))) box.remove();
    };
  }, [kiosk]);

  return null;
}
