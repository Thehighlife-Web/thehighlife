"use client";

import { useSyncExternalStore } from "react";
import { store } from "@/data/site";
import styles from "./StorePromotion.module.css";

const artwork = "Spend $150 or more on any products. Get your choice for 1¢, Find. ½ oz indoor flower or Select 2g all-in-one vape. While supplies last.";

export function useAgeConfirmed() {
  return useSyncExternalStore(subscribe, ageConfirmed, serverSnapshot);
}

function subscribe(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-age"] });
  return () => observer.disconnect();
}

const ageConfirmed = () => document.documentElement.dataset.age === "ok";
const serverSnapshot = () => false;

export default function StorePromotion({ home = false }: { home?: boolean }) {
  // Keep both WebPs out of the initial document, including on cached routes.
  const verified = useAgeConfirmed();
  if (!verified) return null;

  return (
    <aside aria-label="Find. and Select" className={home ? styles.home : styles.promotion}>
      <picture className={styles.poster}>
        <source media="(max-width: 700px)" srcSet="/images/campaigns/find-select-mobile.webp" width="1080" height="810" />
        {/* The two supplied compositions have different intrinsic aspect ratios. */}
        <img src="/images/campaigns/find-select-desktop.webp" width="2048" height="682" alt={artwork} fetchPriority="high" />
      </picture>
      <PromotionNotice />
    </aside>
  );
}

export function PromotionNotice() {
  return (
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
        There may be health risks associated with consumption of this product.
      </div>
    </div>
  );
}
