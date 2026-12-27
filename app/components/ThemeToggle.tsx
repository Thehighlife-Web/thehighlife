"use client";

import { useEffect } from "react";
import { restoreTheme, THEME_KEY, toggleTheme } from "@/lib/theme";
import styles from "./Nav.module.css";

export default function ThemeToggle() {
  useEffect(() => {
    // Reassert the pre-paint choice after hydration and when using Back.
    restoreTheme();
    function sync(event: StorageEvent) {
      if (event.key === THEME_KEY || event.key === null) restoreTheme();
    }
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", restoreTheme);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", restoreTheme);
    };
  }, []);

  // The icon and its accessible name follow the same CSS state as the page.
  return (
    <button type="button" className={styles.theme} onClick={toggleTheme}>
      <span className={styles.sun} title="Switch to light mode">
        <span className="sr-only">Switch to light mode</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23">
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 1.5V4m0 16v2.5M1.5 12H4m16 0h2.5M4.6 4.6l1.8 1.8m11.2 11.2 1.8 1.8m0-14.8-1.8 1.8M6.4 17.6l-1.8 1.8" />
        </svg>
      </span>
      <span className={styles.moon} title="Switch to dark mode">
        <span className="sr-only">Switch to dark mode</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23">
          <path d="M20.8 14.1A9.1 9.1 0 0 1 9.9 3.2a9.1 9.1 0 1 0 10.9 10.9Z" />
          <path d="M17 2q.4 4.6 5 5-4.6.4-5 5-.4-4.6-5-5 4.6-.4 5-5Z" fill="currentColor" stroke="none" />
        </svg>
      </span>
    </button>
  );
}
