"use client";

import { useEffect, useState } from "react";
import { announceBar } from "@/data/site";
import styles from "./Nav.module.css";

/** Keep the whole announcement linked if the offer has no coupon code. */
export default function AnnounceBar() {
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(""), 2600);
    return () => window.clearTimeout(timer);
  }, [status]);

  if (!announceBar) return null;
  const coupon = /:\s*code\s+([\w-]+)$/i.exec(announceBar.text);
  const lead = coupon ? announceBar.text.slice(0, coupon.index) : announceBar.text;

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("Copied");
    } catch {
      setStatus("Code");
    }
  }

  return (
    <div className={styles.announcement}>
      <a href={announceBar.href}>
        {/delivery/i.test(lead) && (
          <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
            <path d="M2 17V5h12v12H9M2 17h2m10-9h4l4 5v4h-2m-6 0h2m-2-4h8" />
            <circle cx="6.5" cy="17.5" r="2.5" /><circle cx="18" cy="17.5" r="2.5" />
          </svg>
        )}
        {lead}
      </a>
      {coupon && (
        <button type="button" onClick={() => copy(coupon[1])} aria-label={`Copy code ${coupon[1]}`}>
          <span aria-live="polite">{status || "Use code"}</span>
          <b>{coupon[1]}</b>
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
            {status === "Copied" ? <path d="m5 12 5 5 9-10" /> :
              <><rect x="8" y="8" width="12" height="13" rx="2" /><path d="M15 5V3H5a2 2 0 0 0-2 2v10h2" /></>}
          </svg>
        </button>
      )}
    </div>
  );
}
