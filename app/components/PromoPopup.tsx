"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { promoPopup, store } from "@/data/site";

/**
 * The promo pop-up — right now, Christmas hours (see promoPopup in data/site.ts). Two
 * kinds: a flyer (kind "image": the picture is the link) or typeset words.
 *
 * ── AFTER THE ORDER-TYPE QUESTION TOO ────────────────────────────────────────
 * OrderTypeGate asks "pickup, curbside or delivery?" right after the 21+ gate,
 * and marks <html data-hl-shoptype-pending> while it's open. This waits for that
 * to be answered, so the two never stack. If the question isn't asked (already
 * answered in this tab), the pop-up comes up as before.
 *
 * ── WHEN IT SHOWS ────────────────────────────────────────────────────────────
 * After the 21+ gate, never over it: the gate is the legal control and must be
 * answered first. The gate sets data-age="ok" on <html>, so that's the cue. On a
 * first visit accepting the gate reloads the page (see AgeGate), so this simply
 * finds the attribute already set; when cookies are blocked there's no reload, so
 * the attribute is watched as well.
 *
 * Once per device per day, keyed on the Eastern date — a two-day event should
 * reach someone on both days, but not on every page they open.
 *
 * ⚠️ IT TAKES ITSELF DOWN at promoPopup.endsAt. Pages render per request (the
 * layout reads the age-gate cookie), so the date is checked on every visit rather
 * than baked in at build time.
 *
 * Not on /kiosk or /signage: those are in-store screens that skip the gate, and a
 * pop-up on a shop tablet is in the way of a customer with nobody to close it.
 *
 * ── PICTURE OR WORDS ─────────────────────────────────────────────────────────
 * A flyer (kind "image") is the whole message, so the picture is the link and its
 * alt text carries the offer for screen readers. Typeset words (the Grand Opening
 * used them) cost nothing to download, stay sharp at any size and reflow on a
 * narrow phone — worth it when there's no finished artwork.
 *
 * Reuses the product modal's backdrop, close button and scroll lock
 * (.modal-back / .modal-x / html.modal-open in globals.css).
 */

const END = promoPopup ? new Date(promoPopup.endsAt).getTime() : 0;

/** Remembers the Eastern date it was last shown on this device. */
const SEEN_KEY = "hl_promo_seen";

/** Set on <html> by OrderTypeGate while "how would you like to shop?" is open. */
const ORDER_PENDING = "data-hl-shoptype-pending";

const easternDate = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());

export default function PromoPopup() {
  const path = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!promoPopup || Date.now() >= END) return;
    if (path.startsWith("/kiosk") || path.startsWith("/signage")) return;

    try {
      if (localStorage.getItem(SEEN_KEY) === easternDate()) return;
    } catch {
      /* private mode: it shows this visit, which is the safe way round */
    }

    const html = document.documentElement;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let mo: MutationObserver | undefined;
    let waitMo: MutationObserver | undefined;

    const reveal = () => {
      try {
        localStorage.setItem(SEEN_KEY, easternDate());
      } catch {
        /* ignore */
      }
      setOpen(true);
    };

    // A beat after the page settles, so it doesn't slam up mid-paint.
    //
    // ⚠️ "Seen today" is written when it OPENS, never before. Accepting the gate
    // RELOADS the page (AgeGate writes the cookie, then reloads so the gate can't
    // come back on iOS). Marking it seen at decision time meant the reload threw
    // away the pending pop-up and the fresh page then skipped it as already seen —
    // so it never appeared on the visit it was meant for.
    //
    // The order-type question opens 450ms after the gate (OrderTypeGate), so by
    // 700ms it's either up — wait for the answer — or isn't coming.
    const show = () => {
      timer = setTimeout(() => {
        if (!html.hasAttribute(ORDER_PENDING)) {
          reveal();
          return;
        }
        waitMo = new MutationObserver(() => {
          if (html.hasAttribute(ORDER_PENDING)) return;
          waitMo?.disconnect();
          timer = setTimeout(reveal, 400);
        });
        waitMo.observe(html, { attributes: true, attributeFilter: [ORDER_PENDING] });
      }, 700);
    };

    if (html.getAttribute("data-age") === "ok") {
      show();
    } else {
      mo = new MutationObserver(() => {
        if (html.getAttribute("data-age") === "ok") {
          mo?.disconnect();
          show();
        }
      });
      mo.observe(html, { attributes: true, attributeFilter: ["data-age"] });
    }
    return () => {
      mo?.disconnect();
      waitMo?.disconnect();
      clearTimeout(timer);
    };
  }, [path]);

  // Escape to close, the page behind held still, and focus moved to the close
  // button so a keyboard isn't left behind the pop-up.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    document.documentElement.classList.add("modal-open");
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("modal-open");
      previous?.focus?.();
    };
  }, [open, close]);

  if (!open || !promoPopup) return null;

  if (promoPopup.kind === "image") {
    const p = promoPopup;
    // Already on the shop page the deal link would only change the address, so
    // open the deal in place the way JSCart's own deal tiles do. Anywhere else
    // it's a plain link: /menu opens on the deal from the #coupon= in the address.
    // A link to just "/menu" has nothing to open when they're already there, so it
    // only closes: following it would reload the page and lose their place.
    const go = (e: MouseEvent<HTMLAnchorElement>) => {
      close();
      const [hrefPath, hash = ""] = p.href.split("#");
      const coupon = Number(new URLSearchParams(hash).get("coupon"));
      const w = window.ProteusWidget;
      if (path === hrefPath && !hash) {
        e.preventDefault();
      } else if (path === hrefPath && coupon && typeof w?._filterByCoupon === "function") {
        e.preventDefault();
        w._filterByCoupon(coupon);
      }
    };
    return (
      <div className="modal-back" role="presentation" onClick={close}>
        <div
          className="promo promo--image"
          role="dialog"
          aria-modal="true"
          aria-label="Today's special"
          onClick={(e) => e.stopPropagation()}
        >
          <button ref={closeRef} className="modal-x" type="button" onClick={close} aria-label="Close">
            ✕
          </button>
          <a className="promo-art" href={p.href} onClick={go}>
            <Image
              src={p.image}
              width={p.width}
              height={p.height}
              alt={p.alt}
              sizes="(max-width: 600px) 92vw, 520px"
              priority
            />
          </a>
          <div className="promo-actions">
            <a className="btn primary" href={p.href} onClick={go}>
              {p.cta} →
            </a>
            <button className="btn ghost" type="button" onClick={close}>
              Keep browsing
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-back" role="presentation" onClick={close}>
      <div
        className="promo"
        role="dialog"
        aria-modal="true"
        aria-labelledby="promo-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button ref={closeRef} className="modal-x" type="button" onClick={close} aria-label="Close">
          ✕
        </button>

        <div className="promo-msg">
          <h2 className="promo-title" id="promo-title">
            {promoPopup.title}
          </h2>
          <p className="promo-body">{promoPopup.body}</p>
          <p className="promo-tagline">{promoPopup.tagline}</p>
          <p className="promo-where">
            <span className="promo-dates">{promoPopup.dates}</span>
            {/* The address opens directions. It closes the pop-up on the way out, so
                nobody comes back from the Maps app to find it still sitting there. */}
            <a
              className="promo-address"
              href={store.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Get directions to ${promoPopup.address}`}
              onClick={close}
            >
              {promoPopup.address}
            </a>
          </p>
        </div>

        <div className="promo-actions">
          <a className="btn primary" href={promoPopup.href} onClick={close}>
            {promoPopup.cta} →
          </a>
          <button className="btn ghost" type="button" onClick={close}>
            Keep browsing
          </button>
        </div>
      </div>
    </div>
  );
}
