"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { shopCategories, store } from "@/data/site";
import { openCart } from "@/lib/cart";
import CategoryBar from "./CategoryBar";
import DealBanner from "./DealBanner";
import AnnounceBar from "./AnnounceBar";
import NavSearch from "./NavSearch";
import { currentOrderToken, useOrderChoice } from "./OrderTypeGate";
import styles from "./Nav.module.css";

// Preserve full-page navigation. The Proteus shop and the lazy home shelf
// each own a page-scoped widget with listeners attached to the window.
const HOME = { href: "/", label: "Home" };
const LINKS = [
  { href: "/deals", label: "Deals" },
  { href: "/loyalty", label: "Rewards" },
  { href: "/visit", label: "Visit us" },
];
// The shared category list already includes All Deals.
const MOBILE_LINKS = [HOME, ...LINKS.filter(link => !shopCategories.some(c => c.href === link.href))];

function Chevron() {
  return <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>;
}

export default function Nav() {
  const path = usePathname();
  return <StoreNav key={path} path={path} />;
}

function StoreNav({ path }: { path: string }) {
  const [panel, setPanel] = useState<"menu" | "search" | null>(null);
  const [cartCount, setCartCount] = useState<number | null>(null);
  const [initials, setInitials] = useState<string | null>(null);
  const [orderToken, setOrderToken] = useState<string | null>(null);
  const order = useOrderChoice();
  const method = order?.options.find(o => o.token === orderToken);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!panel) return;
    const group = panel === "menu" ? menuRef.current : searchRef.current;
    const breakpoint = window.matchMedia(panel === "menu" ? "(max-width: 64rem)" : "(max-width: 45rem)");
    const dismiss = () => setPanel(null);
    function outside(event: Event) {
      if (event.target instanceof Node && !group?.contains(event.target)) dismiss();
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.isComposing) return;
      event.preventDefault();
      dismiss();
      group?.querySelector("button")?.focus();
    }
    breakpoint.addEventListener("change", dismiss);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      breakpoint.removeEventListener("change", dismiss);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [panel]);

  // Keep JSCart authoritative. Before the lazy widget mounts we show "Cart",
  // not a guessed total. The selected method can also change inside the widget.
  useEffect(() => {
    function read() {
      setOrderToken(currentOrderToken(order?.selected));
      const w = window.ProteusWidget;
      if (!w) return;
      try {
        const count = w.getCartCount?.();
        if (count != null && Number.isFinite(Number(count))) setCartCount(Number(count));
      } catch {}
      try {
        const user = w.isAuthenticated?.() && w.getCurrentUser?.();
        const first = user?.firstName?.[0] ?? "";
        const last = user?.lastName?.[0] ?? "";
        setInitials(user ? (first + last).toUpperCase() || "?" : null);
      } catch {}
    }
    const initial = window.setTimeout(read, 0);
    const timer = window.setInterval(read, 1500);
    // Background tabs throttle timers. Re-read this tab's widget when it
    // returns, and react immediately to another tab writing the shared key.
    window.addEventListener("storage", read);
    window.addEventListener("focus", read);
    window.addEventListener("pageshow", read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener("focus", read);
      window.removeEventListener("pageshow", read);
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [order?.selected]);

  function openAccount() {
    setPanel(null);
    const w = window.ProteusWidget;
    if (path === "/menu" && w?.showLoginModal) {
      if (w.isAuthenticated?.()) w.showAccount?.();
      else w.showLoginModal();
      return;
    }
    window.location.href = "/menu?login=1";
  }

  const link = ({href, label}: { href: string; label: string }) => (
    <a key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</a>
  );
  const accountLabel = initials ? "Your account" : "Sign in";
  const city = store.addressLine2.replace(/\s+\d{5}$/, "");

  return (
    <nav id="nav" className={styles.header} aria-label="Main">
      <AnnounceBar />
      <DealBanner />
      <div className={styles.row}>
        <a className={styles.logo} href={HOME.href} aria-label={`${store.name} — home`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img width={260} height={112} src="/images/logo.webp" alt={store.name} />
        </a>
        <div ref={menuRef} className={styles.menu}>
          <button
            className={styles.trigger}
            aria-expanded={panel === "menu"}
            aria-controls="nav-menu"
            aria-label={panel === "menu" ? "Close menu" : "Open menu"}
            onClick={() => setPanel(panel === "menu" ? null : "menu")}
          >
            <span>Menu<Chevron /></span>
            <svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true">
              <path d={panel === "menu" ? "m5 5 14 14M19 5 5 19" : "M2 5h20M2 12h20M2 19h20"} />
            </svg>
          </button>
          <div
            className={styles.panel}
            id="nav-menu"
            hidden={panel !== "menu"}
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest("a")) setPanel(null);
            }}
          >
            <div className={styles.mobileLinks}>
              {MOBILE_LINKS.map(link)}
              <button onClick={openAccount}>{accountLabel}</button>
            </div>
            <CategoryBar />
            <div className={styles.more}>
              {link({ href: "/merch", label: "Merch" })}
              {link({ href: "/about", label: "About" })}
            </div>
          </div>
        </div>
        <div className={styles.links}>{LINKS.map(link)}</div>
        <div className={styles.search} ref={searchRef}>
          <button
            ref={searchButton}
            className={styles.searchToggle}
            aria-label={panel === "search" ? "Close search" : "Search products"}
            aria-controls="navsearch"
            aria-expanded={panel === "search"}
            onClick={() => setPanel(panel === "search" ? null : "search")}
          >
            <svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5" />
            </svg>
          </button>
          <NavSearch
            expanded={panel === "search"}
            close={() => {
              if (panel === "search") searchButton.current?.focus();
              setPanel(null);
            }}
          />
        </div>
        {order && order.options.length > 1 ? (
          <button
            className={styles.method}
            data-change-order=""
            aria-haspopup="dialog"
            onClick={(event) => order.change(event.currentTarget)}
          >
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="2.8" />
            </svg>
            <span>
              <b>{method?.token === "pickup" ? "Pickup" : method?.label ?? "Order type"}<Chevron /></b>
              <small>{city}</small>
            </span>
          </button>
        ) : (
          <a className={styles.location} href="/visit">{city}</a>
        )}
        <div className={styles.actions}>
          <button className={styles.account} onClick={openAccount} aria-label={accountLabel} title={accountLabel}>
            {initials || (
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                <circle cx="12" cy="7" r="4" /><path d="M4 21v-1a8 6 0 0 1 16 0v1" />
              </svg>
            )}
          </button>
          <button
            className={`nav-cart ${styles.cart}`}
            onClick={openCart}
            aria-label={cartCount !== null ? `View cart, ${cartCount} item${cartCount === 1 ? "" : "s"}` : "View cart"}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M4 7.5h16l.8 12a2 2 0 0 1-2 2H5.2a2 2 0 0 1-2-2zM8.5 9V6a3.5 3.5 0 0 1 7 0v3" />
            </svg>
            <span className={cartCount === null ? styles.cartWord : undefined}>{cartCount ?? "Cart"}</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
