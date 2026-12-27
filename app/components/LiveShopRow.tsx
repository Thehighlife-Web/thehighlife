"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { liveRowTabs, type LiveRowTab } from "@/data/site";
import ProteusShop from "./ProteusShop";

/**
 * The homepage's live product row: REAL JSCart tiles — the same cards as the menu,
 * with working Add buttons and quantity steppers — with tabs over them for what to
 * show (On Sale, a category, Top Sellers; see liveRowTabs in data/site.ts).
 *
 * ── WHY TABS AND NOT SEVERAL ROWS ────────────────────────────────────────────
 * JSCart runs ONCE per page: window.ProteusWidget is a single instance with a
 * single container. So "a row of Flower AND a row of Edibles AND a row of top
 * sellers", the way a Dutchie site stacks carousels, isn't available. One shop
 * driven by tabs is the same merchandising with tiles that can actually add to
 * the cart, which those carousels can't.
 *
 * Each tab drives the shop through its own public controls:
 *   On Sale    showOnSale()                  — newest first (ProteusSortFix)
 *   A category filterByCategory(cat)         — Best Sellers order
 *   Top Sellers filterByCategory('0') + popular (ProteusSortFix requests the top ten)
 * filterByCategory keeps whatever sort is set, so sortBy('popular') is only sent
 * once, the first time a non-sale tab is opened.
 *
 * ── FOUR GUARDS FOR A FULL SHOP ON A PAGE THAT ISN'T THE SHOP ────────────────
 *
 *  1. LOADED LATE. The widget is ~585KB. It's only mounted once the section is
 *     within ~200px of the screen, so a visitor who never scrolls that far never
 *     downloads it.
 *
 *  2. IT MUST NOT SCROLL THE PAGE. JSCart's scrollToResults() drags the window to
 *     its product list after every filter change — that's every tab tap here —
 *     which on the homepage would yank visitors down the page. window.scrollTo is
 *     wrapped to drop calls whose stack comes from scrollToResults (the widget is
 *     unminified; the name is stable). Every other scroll is untouched.
 *
 *  3. THE HOMEPAGE'S OWN LINKS AREN'T SHOP STATES. The hero's "#deals" / "#shop"
 *     and the footer's "#top" fire popstate, and JSCart would read them as "no
 *     filters" and reset the row. A popstate listener registered BEFORE the
 *     widget's swallows those — only hashes the widget wrote (they carry "view=")
 *     reach it. Next.js's router listener is registered at hydration, before this
 *     one, so it's unaffected. If a product pop-up is open when one of those Back
 *     steps lands, it's closed here, since the widget won't hear about it.
 *
 *  4. NO DEAD BACK STEPS. showOnSale/filterByCategory/sortBy each end in
 *     pushState(); without this every tab tap would add a Back step that appears
 *     to do nothing. They're made replaces for the duration of each call.
 *
 * Checkout still requires JSCart's "powered by" footer to be visible (it refuses
 * otherwise), so the CSS leaves it in place.
 */

// A stable array prevents restarting the loading effect on every render.
const regularTabs = liveRowTabs.filter((t) => t.key !== "onsale");
/** Hashes JSCart writes always carry a view — "#view=products&onsale=1". */
const WIDGET_HASH = /(^#|&)view=/;

const tabHref = (t: LiveRowTab) =>
  t.key === "onsale"
    ? "/menu#view=products&onsale=1"
    : t.key === "category"
      ? `/menu#view=products&cat=${t.cat}`
      : "/menu#view=products&cat=0&sort=popular";

const tabCta = (t: LiveRowTab) =>
  t.key === "onsale" ? "View All On Sale" : t.key === "top" ? "View top sellers" : `View All ${t.label}`;

export default function LiveShopRow({ hasOnSale }: { hasOnSale: boolean }) {
  // Nothing on sale today: drop that tab rather than open on an empty row.
  const tabs = hasOnSale ? liveRowTabs : regularTabs;

  const hostRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const [delayed, setDelayed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const [topUnavailable, setTopUnavailable] = useState(false);
  const sortedByPopular = useRef(false);
  const requested = useRef(0);
  const updating = useRef(false);

  // 1. Mount the shop only when the row is about to come on screen.
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      setMounted(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setMounted(true);
          io.disconnect();
        }
      },
      // Begin loading as the shelf approaches the viewport.
      { rootMargin: "200px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // 2 + 3. Installed on mount — before the widget exists, so before its listeners.
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if (WIDGET_HASH.test(location.hash)) return;
      e.stopImmediatePropagation();
      if (document.getElementById("proteus-product-modal")) {
        window.ProteusWidget?.closeProductModal?.();
      }
    };
    window.addEventListener("popstate", onPop);

    const nativeScrollTo = window.scrollTo;
    const guarded = function (this: Window, ...args: unknown[]) {
      if (/scrollToResults/.test(new Error().stack || "")) return;
      return (nativeScrollTo as (...a: unknown[]) => void).apply(this, args);
    } as typeof window.scrollTo;
    window.scrollTo = guarded;

    return () => {
      window.removeEventListener("popstate", onPop);
      if (window.scrollTo === guarded) window.scrollTo = nativeScrollTo;
    };
  }, []);

  /** 4. Point the shop at one tab, without leaving Back steps behind. */
  const apply = useCallback(async (tab: LiveRowTab) => {
    const w = window.ProteusWidget;
    if (!w) return;
    const push = history.pushState;
    history.pushState = function (this: History, ...args: Parameters<History["pushState"]>) {
      if (args[0]?.proteusState) return history.replaceState.apply(this, args);
      return push.apply(this, args);
    };
    try {
      if (tab.key === "onsale") {
        await w.showOnSale();
      } else {
        if (!sortedByPopular.current) {
          await w.sortBy?.("popular");
          sortedByPopular.current = true;
        }
        // "0" selects the flat grid. An empty value opens grouped rows.
        await w.filterByCategory(tab.key === "category" ? tab.cat : "0");
        if (tab.key === "top") {
          const count = hostRef.current?.querySelector<HTMLElement>("#proteus_shop")?.dataset.hlTopSellers;
          setTopUnavailable(!Number(count));
        }
      }
    } catch {
      setDelayed(true);
      return false;
    } finally {
      history.pushState = push;
    }
    return true;
  }, []);

  // Use the completion of the initial render even when the brand list is empty.
  useEffect(() => {
    if (!mounted || (ready && !busy)) return;
    const timeout = window.setTimeout(() => setDelayed(true), 12000);
    return () => window.clearTimeout(timeout);
  }, [mounted, ready, busy]);

  const startShelf = useCallback(async () => {
    if (tabs.length && await apply(tabs[0])) {
      setReady(true);
      setDelayed(false);
    }
  }, [apply, tabs]);

  const pick = async (i: number) => {
    if (i === requested.current && !delayed) return;
    requested.current = i;
    setActive(i);
    // On phones the chips are one scrolling line, so the chosen one can sit off
    // screen. Bring it into view by moving the STRIP's own scroll — scrollIntoView
    // would move the page as well.
    const strip = tabsRef.current;
    const chip = strip?.children[i] as HTMLElement | undefined;
    if (strip && chip) {
      strip.scrollTo({
        left: Math.max(0, chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2),
        behavior: "smooth",
      });
    }
    // Widget calls share one set of filters. Serialize them and honor the
    // last tap during a pending request without flashing the wrong category.
    if (updating.current) return;
    updating.current = true;
    setBusy(true);
    setDelayed(false);
    try {
      let next: number;
      do {
        next = requested.current;
        const ok = await apply(tabs[next]);
        if (ok) setDelayed(false);
      } while (next !== requested.current);
    } finally {
      updating.current = false;
      setBusy(false);
    }
  };

  const current = tabs[active];
  const showUnavailable = current?.key === "top" && topUnavailable && !busy;

  return (
    <>
      <div className="liverow-head">
        <div className="liverow-tabs" role="tablist" aria-label="What to show" ref={tabsRef}>
          {tabs.map((t, i) => (
            <button
              key={t.label}
              type="button"
              role="tab"
              aria-selected={i === active}
              className={i === active ? "liverow-tab on" : "liverow-tab"}
              onClick={() => pick(i)}
              disabled={!ready}
            >
              {t.label}
            </button>
          ))}
        </div>

        {current && !showUnavailable && (
          <a className="btn ghost onsale-all" href={tabHref(current)}>
            {tabCta(current)}
          </a>
        )}
      </div>

      <div
        ref={hostRef}
        className={ready && !busy && !delayed && !showUnavailable ? "onsale-shop is-ready" : "onsale-shop"}
        aria-busy={(!ready && !delayed) || busy}
      >
        {(!ready || busy || delayed || showUnavailable) && (
          <div className="onsale-shop-loading" role="status">
            {showUnavailable ? (
              <span>Top sellers are unavailable right now. <a className="hl-more" href="/menu">Browse the menu</a></span>
            ) : delayed ? (
              <span>The shelf is taking longer than usual. <a className="hl-more" href="/menu">Open the menu</a></span>
            ) : "Loading the shelf…"}
          </div>
        )}
        {mounted && <ProteusShop onReady={startShelf} />}
      </div>
    </>
  );
}
