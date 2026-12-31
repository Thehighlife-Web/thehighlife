"use client";

import { useSyncExternalStore } from "react";
import { store } from "@/data/site";
import { gudtripEnds, gudtripPhase, gudtripStarts } from "@/lib/gudtrip";
import styles from "./GudtripEvent.module.css";

const directions = "https://www.google.com/maps/dir/?api=1&destination=" +
  encodeURIComponent(store.name + ", " + store.addressLine1 + ", " + store.addressLine2) +
  "&destination_place_id=ChIJb2q4vukr6IkRDX3Do6EQWU8";
const artwork = "Gudtrip pop-up at The High Life. December 31, 3–6 PM. Buy a Gudtrip all-in-one, get a Gudtrip hash hole. In store only. 1300 N Wellwood Ave, West Babylon, NY. Ages 21+.";

function snapshot() {
  return gudtripPhase(document.documentElement.dataset.age, Date.now());
}

function subscribe(notify: () => void) {
  if (Date.now() >= gudtripEnds) return () => {};
  let timer: number;
  const check = () => {
    window.clearTimeout(timer);
    const now = Date.now();
    if (now < gudtripEnds) {
      const next = now < gudtripStarts ? gudtripStarts : gudtripEnds;
      timer = window.setTimeout(check, Math.min(next - now, 2_147_483_647));
    }
    notify();
  };
  const gate = new MutationObserver(check);
  gate.observe(document.documentElement, { attributes: true, attributeFilter: ["data-age"] });
  document.addEventListener("visibilitychange", check);
  window.addEventListener("pageshow", check);
  check();
  return () => {
    gate.disconnect();
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", check);
    window.removeEventListener("pageshow", check);
  };
}

export default function GudtripEvent({ home = false }: { home?: boolean }) {
  // Cached menu pages also start closed. Do not mount the artwork on the
  // server, during the entrance animation, or for someone who declines.
  const phase = useSyncExternalStore(subscribe, snapshot, () => null);
  if (!phase) return null;

  return (
    <aside aria-label="Gudtrip in-store pop-up" className={`${styles.event} ${home ? styles.home : ""}`}>
      <a href={directions} className={styles.poster} target="_blank" rel="noopener noreferrer"
        aria-label={`${artwork} ${phase === "live" ? "Happening now. " : ""}Get directions.`}>
        <picture>
          <source media="(max-width: 850px)" srcSet="/images/events/gudtrip-dec31-mobile.webp" width="1080" height="432" />
          {/* Both supplied WebPs are already sized and compressed for their layouts. */}
          <img src="/images/events/gudtrip-dec31-desktop.webp" width="1920" height="320" alt={artwork} fetchPriority="high" />
        </picture>
      </a>
      <div className={styles.caption}>
        <div className={styles.details}>
          <span>{store.name} <span>{store.license}</span></span>
          <span>HOPEline <span>1-877-8-HOPENY</span> <span>Text HOPENY</span>{" "}
            <a href="https://oasas.ny.gov/hopeline" target="_blank" rel="noopener noreferrer">oasas.ny.gov/hopeline</a>
          </span>
        </div>
        <div className={styles.notice}>
          For use only by persons 21 years of age and older. Keep out of reach of children and pets.
          If someone accidentally consumes cannabis, contact the Poison Center. Consume responsibly.
          Cannabis can be addictive.
        </div>
      </div>
    </aside>
  );
}
