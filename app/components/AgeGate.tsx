"use client";

import { useEffect, useRef, useState } from "react";
import { store } from "@/data/site";

const KEY = "hl_age_verified";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * NY requires digital cannabis advertising to keep under-21 visitors out.
 *
 * ── ONE TAB, ONE ANSWER ──────────────────────────────────────────────────────
 * Confirming 21+ is remembered in sessionStorage, which browsers scope to a
 * single tab. So every new tab asks again, which is what the shop wants. It used
 * to be a 1-year cookie plus localStorage plus a server-rendered flag, and the
 * effect was that a desktop visitor was asked once and never again for a year —
 * the gate looked like it had stopped working.
 *
 * ⚠️ Deliberately NOT a cookie. A cookie is shared by every tab and window, so
 * any cookie here defeats the whole point. Don't add one back.
 *
 * ── WHY THE ANSWER IS HELD IN TWO PLACES ─────────────────────────────────────
 * The boot script in layout.tsx sets data-age="ok" before first paint, so moving
 * between pages in the same tab never flashes the gate. But on iOS Safari React
 * drops DOM attributes it doesn't own when it hydrates, and the gate used to
 * come back on every page load there. So this component ALSO reads
 * sessionStorage into React state and re-asserts the attribute: React owns the
 * decision, and no re-render can drop it.
 *
 * Re-asserting matters for more than the gate — PromoPopup and OrderTypeGate
 * both wait on data-age before they show anything.
 *
 * Fails CLOSED: if the script and storage both fail, nothing sets the attribute,
 * and globals.css keeps the gate up with the page behind it locked.
 */
export default function AgeGate() {
  const [denied, setDenied] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const gate = useRef<HTMLDivElement>(null);
  const flight = useRef<HTMLVideoElement>(null);
  const finishFlight = useRef<(() => void) | null>(null);

  // Already said yes in THIS tab: put the attribute back, in case hydration
  // dropped the one the boot script set. CSS does the hiding from there
  // (html[data-age="ok"] .agegate), which is why this sets no state — an effect
  // is for syncing an external system, and the <html> attribute is exactly
  // that. Setting state here is also what react-hooks/set-state-in-effect
  // rightly objects to.
  useEffect(() => {
    const html = document.documentElement;
    if (html.dataset.age) return;
    try {
      if (sessionStorage.getItem(KEY) === "1") {
        html.dataset.age = "ok";
        return;
      }
    } catch {
      /* storage blocked: stay closed and let them answer again */
    }
    // Only fetch the silent clip when the visitor is actually seeing the gate.
    const clip = flight.current;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (clip && !window.matchMedia(REDUCED_MOTION).matches && !connection?.saveData) {
      clip.preload = "auto";
      clip.src = "/images/entrance/flight.mp4";
    }
    return () => { finishFlight.current?.(); };
  }, []);

  function accept() {
    const html = document.documentElement;
    if (html.dataset.age || denied) return;
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      /* blocked: it holds for this page via React state below, and the next
         page asks again — which is the safe way round for an age gate */
    }
    const motion = window.matchMedia(REDUCED_MOTION);
    if (motion.matches || document.hidden) {
      html.dataset.age = "ok";
      setAccepted(true);
      return;
    }

    // The CSS and video are decorative. Never wait for a media event to unlock
    // the page (especially when an iPhone blocks playback in Low Power Mode).
    const finish = () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", finish);
      motion.removeEventListener("change", finish);
      finishFlight.current = null;
      html.dataset.age = "ok";
      setAccepted(true);
    };
    finishFlight.current = finish;
    // Let the last cloud layer finish even if the first paint takes a beat.
    // The timeout also unlocks the page if CSS animations are unavailable.
    const timer = window.setTimeout(finish, 2250);
    html.dataset.age = "entering";
    document.addEventListener("visibilitychange", finish);
    motion.addEventListener("change", finish);
    gate.current?.focus({ preventScroll: true });
    const clip = flight.current;
    if (clip?.src) void clip.play().catch(() => { /* The cloud layers still fly. */ });
  }

  if (accepted) return null;

  return (
    <div
      className="agegate"
      ref={gate}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gateQ"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (!finishFlight.current) return;
        if (event.key === "Tab") event.preventDefault();
        if (event.key === "Escape") finishFlight.current();
      }}
    >
      <div className="gate-scene" aria-hidden="true">
        <div className="gate-sky" />
        <div className="gate-horizon">
          <div className="gate-bank bank-west" />
          <div className="gate-bank bank-east" />
          <div className="gate-bank bank-low" />
          <div className="gate-bank bank-high" />
        </div>
        <div className="gate-shade" />
        {!denied && (
          <video ref={flight} muted playsInline preload="none" disablePictureInPicture
            onPlaying={(event) => { event.currentTarget.dataset.playing = ""; }} />
        )}
        <div className="gate-light" onAnimationEnd={() => finishFlight.current?.()} />
        <div className="gate-front front-left" />
        <div className="gate-front front-right" />
      </div>
      <div className="gate-box">
        {denied ? (
          <>
            <h2 className="gate-q" id="gateQ">
              Come Back
              <br />
              <span className="g">At 21</span>
            </h2>
            <p className="gate-sub">
              You must be 21 or older to enter this site. Thanks for stopping by — see you when
              you&rsquo;re of age.
            </p>
            <p className="gate-legal">
              Concerned about cannabis use? Text HOPENY, call 1-877-8-HOPENY, or visit
              oasas.ny.gov/HOPELine
            </p>
          </>
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="gate-logo" src="/images/logo.webp" alt={store.name} />
            <h2 className="gate-q" id="gateQ">
              Are You
              <br />
              <span className="g">21 Or Older?</span>
            </h2>
            <p className="gate-sub">
              You must be 21 years of age or older to enter this site and shop at {store.name}.
            </p>
            <div className="gate-btns">
              <button className="btn primary" type="button" onClick={accept}>
                Yes, I&rsquo;m 21+
              </button>
              <button className="btn ghost" type="button" onClick={() => { if (!finishFlight.current) setDenied(true); }}>
                No, I&rsquo;m Under 21
              </button>
            </div>
            <p className="gate-legal">
              By entering, you confirm you are 21 or older, consent to view cannabis products and
              promotions, and agree to consume responsibly.
              Licensed by the New York State Office of Cannabis Management. NYS OCM# {store.license}.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
