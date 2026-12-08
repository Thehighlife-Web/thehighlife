"use client";

import { useEffect } from "react";

/**
 * "♥ My Favorites" in the sidebar's Browse list, between What's New and All
 * Products, so customers can find what they tapped the heart on.
 *
 * JSCart already has a favorites page (ProteusWidget.showFavorites: the saved
 * products as cards, with a Back button); it was only reachable from a header
 * button this site doesn't use. This adds a sidebar entry that opens it, styled
 * like On Sale / What's New, with the number saved beside it. JSCart redraws the
 * sidebar on every category, filter and sort, so an observer puts it back.
 *
 * Favorites live in this browser (localStorage, JSCart's own key). Opening the
 * page makes one products request for the saved ids — the same call JSCart's own
 * Favorites button makes, only when someone taps it.
 *
 * Kiosk: the tablet is shared, and JSCart's reset between shoppers clears the
 * cart but not favorites, so the next shopper would see the last one's. The kiosk
 * reloads for every new shopper, so favorites are cleared on load. This effect
 * runs before ProteusShop's (children's effects run first), so before JSCart
 * reads them in init().
 */
const WISHLIST_KEY = "proteus_wishlist_highlife"; // JSCart: 'proteus_wishlist_' + client
const ITEM = "hl-nav-favorites";

type Widget = { showFavorites?: () => unknown };

function savedCount(): number {
  try {
    const list = JSON.parse(localStorage.getItem(WISHLIST_KEY) || "[]");
    return Array.isArray(list) ? list.length : 0;
  } catch {
    return 0;
  }
}

/** Writes only on a real change, so the shop observer doesn't loop on our own edits. */
function setCount(item: Element, n: number): void {
  let pill = item.querySelector<HTMLElement>(".proteus-tree-count");
  if (n <= 0) {
    pill?.remove();
    return;
  }
  if (!pill) {
    pill = document.createElement("span");
    pill.className = "proteus-tree-count";
    pill.style.marginLeft = "auto";
    item.append(pill);
  }
  const text = `(${n})`;
  if (pill.textContent !== text) pill.textContent = text;
}

function build(): HTMLElement {
  const item = document.createElement("div");
  item.className = `proteus-tree-all ${ITEM}`;
  item.setAttribute("role", "button");
  item.tabIndex = 0;
  // Static markup; the count is set as text.
  item.innerHTML = '<i class="fas fa-heart" aria-hidden="true"></i><span>My Favorites</span>';
  return item;
}

function place(shop: HTMLElement): void {
  const sidebar = shop.querySelector("#proteus-sidebar");
  if (!sidebar) return;
  const existing = sidebar.querySelector(`.${ITEM}`);
  if (existing) {
    setCount(existing, savedCount());
    return;
  }
  const anchor = sidebar.querySelector(".proteus-nav-allproducts");
  if (!anchor) return;
  const item = build();
  setCount(item, savedCount());
  anchor.before(item);
}

function open(): void {
  // Close the phone/kiosk "More" panel first, as JSCart's own entries do.
  const sidebar = document.getElementById("proteus-sidebar");
  if (sidebar?.classList.contains("mobile-open")) {
    sidebar.classList.remove("mobile-open");
    document.body.style.overflow = "";
  }
  (window.ProteusWidget as Widget | undefined)?.showFavorites?.();
}

export default function FavoritesNav({ kiosk = false }: { kiosk?: boolean }) {
  useEffect(() => {
    if (kiosk) {
      try {
        localStorage.removeItem(WISHLIST_KEY);
      } catch {
        /* storage blocked: nothing saved to clear */
      }
    }

    let observer: MutationObserver | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    const attach = () => {
      const shop = document.getElementById("proteus_shop");
      if (!shop) return false;
      place(shop);
      // Our own insert triggers one more pass, which finds the item and stops.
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

    const refresh = () => {
      const item = document.querySelector(`#proteus-sidebar .${ITEM}`);
      if (item) setCount(item, savedCount());
    };

    // Capture phase: the item sits among JSCart's rows, and the ♥ buttons stop
    // their click from bubbling.
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (target?.closest?.(`#proteus-sidebar .${ITEM}`)) {
        e.preventDefault();
        e.stopPropagation();
        open();
        return;
      }
      // A ♥ was tapped: JSCart saves the change in its own handler, right after this.
      if (target?.closest?.(".proteus-wishlist-btn")) setTimeout(refresh, 0);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const target = e.target as Element | null;
      if (!target?.closest?.(`#proteus-sidebar .${ITEM}`)) return;
      e.preventDefault();
      open();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === WISHLIST_KEY) refresh();
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("storage", onStorage);

    return () => {
      observer?.disconnect();
      if (timer) clearInterval(timer);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("storage", onStorage);
      for (const el of Array.from(document.querySelectorAll(`.${ITEM}`))) el.remove();
    };
  }, [kiosk]);

  return null;
}
