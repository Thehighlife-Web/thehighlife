import { priceMatchEnabled } from "@/data/site";
import styles from "./PriceMatch.module.css";

export default function PriceMatch({ home = false }: { home?: boolean }) {
  if (!priceMatchEnabled) return null;

  return (
    <a className={home ? styles.banner : styles.compact} href="/faq#price-match">
      <svg className={styles.tag} viewBox="0 0 72 64" aria-hidden="true">
        <g stroke="currentColor" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round">
          <path fill="currentColor" d="M13 34 32 10Q34 7 38 7L57 6Q63 6 63 12L62 31Q62 34 59 37L37 57Q33 61 28 57L13 43Q9 39 13 34Z" />
          <path fill="#fffef5" d="M10 30 29 6Q31 3 35 3L54 2Q60 2 60 8L59 27Q59 30 56 33L34 53Q30 57 25 53L10 39Q6 35 10 30Z" />
          <circle cx="49" cy="13" r="4.5" fill="#60fa97" />
          <path fill="none" strokeWidth="4.5" d="m21 32 8 7 11-17" />
        </g>
        <path fill="currentColor" d="M11 4Q12 12 20 13Q12 14 11 22Q10 14 2 13Q10 12 11 4ZM60 39Q61 49 71 50Q61 51 60 61Q59 51 49 50Q59 49 60 39Z" />
      </svg>
      {home ? (
        <span className={styles.copy}>
          <strong>We match prices</strong>
          Show us a lower price on the same product at any other Long Island dispensary.
        </span>
      ) : (
        <span>We match any Long Island dispensary’s price.</span>
      )}
      <span className={styles.action}>
        <span>How it works</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 12h16m-7-7 7 7-7 7" />
        </svg>
      </span>
    </a>
  );
}
