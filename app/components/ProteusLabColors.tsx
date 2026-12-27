"use client";

import { useEffect } from "react";

/**
 * Tags every cannabinoid the cart prints so globals.css can keep it readable: the
 * Cannabinoids box under "Lab Results", the lab badges, and the "THC: 8.5995mg"
 * chips on product cards. (Each used to have its own colour; they are all white
 * now, so the blue buying buttons are the only thing that stands out.)
 *
 * Proteus builds the Cannabinoids box on THEIR server (product.cannabinoidPanel)
 * and ships it with its own <style> written for a white page — #212529 / #333 /
 * #6c757d text. On our dark skin that came out dark grey on near-black. The
 * readable colours are plain CSS in globals.css (search "Lab Results").
 *
 * CSS alone can't tell one cannabinoid from another, though: the name is only in
 * the text, never in a class —
 *     <div class="cnp-row"><span>CBN</span><b>0.04%</b></div>
 *     <span class="proteus-product-tag">THC: 8.5995mg</span>
 * So this reads that name and tags the element data-cann="thc|cbd|cbg|…" for the
 * CSS. Names it doesn't know get "other".
 *
 * ── COST ──────────────────────────────────────────────────────────────────────
 * Zero requests. It never calls Proteus; it only reads HTML the widget already
 * put on the page. Mounted once in layout.tsx so it covers every product on every
 * page the cart runs on (menu, deals, homepage, kiosk) — the product pop-up is
 * appended to <body>, outside #proteus_shop, so this watches <body>.
 *
 * Harmless in stock-Proteus mode: the tags still land, but the CSS that reads
 * them is switched off under html[data-proteus-stock].
 */

/** Which colour family a cannabinoid label belongs to. */
function kindOf(label: string): string {
  const s = label
    .toLowerCase()
    .replace(/total|delta|δ|[\s\-_.]/g, "") // "Total THC", "Δ9-THC", "Delta-8 THC"
    .replace(/^d?[89]/, ""); // "D9THC" / "9THC" -> "THC"
  if (s.startsWith("thcv")) return "thcv";
  if (s.startsWith("thc")) return "thc"; // THC, THCa, Total THC, Δ8/Δ9
  if (s.startsWith("cbdv")) return "cbdv";
  if (s.startsWith("cbd")) return "cbd"; // CBD, CBDa
  if (s.startsWith("cbg")) return "cbg";
  if (s.startsWith("cbn")) return "cbn";
  if (s.startsWith("cbc")) return "cbc";
  if (s.startsWith("terp")) return "terp";
  return "other";
}

/** Everywhere JSCart prints a cannabinoid, and where its name sits in that markup. */
const SOURCES: [selector: string, label: (el: HTMLElement) => string][] = [
  // Lab Results → Cannabinoids box: <div class="cnp-row"><span>CBN</span><b>0.04%</b></div>
  [".cnp .cnp-head", (el) => el.querySelector("span")?.textContent ?? ""],
  [".cnp .cnp-row", (el) => el.querySelector("span")?.textContent ?? ""],
  // Lab Results badges, shown when a product has no Cannabinoids box:
  // <span class="proteus-lab-badge"><span class="proteus-lab-label">THC</span>…
  [".proteus-lab-badge", (el) => el.querySelector(".proteus-lab-label")?.textContent ?? ""],
  // Product-card chips: <span class="proteus-product-tag">THC: 8.5995mg</span>.
  // Only "NAME: value" chips count — the strain chip shares the class, and a
  // strain chip reading just "CBD" must not turn blue.
  [
    ".proteus-product-tag",
    (el) => {
      const text = el.textContent ?? "";
      const colon = text.indexOf(":");
      return colon > 0 ? text.slice(0, colon) : "";
    },
  ],
];

/** Tags everything not yet tagged. Already-tagged ones are skipped. */
function tagAll(): void {
  for (const [selector, label] of SOURCES) {
    document.querySelectorAll<HTMLElement>(`${selector}:not([data-cann])`).forEach((el) => {
      el.dataset.cann = kindOf(label(el));
    });
  }
}

export default function ProteusLabColors() {
  useEffect(() => {
    tagAll();
    let queued = false;
    // childList only: our own attribute writes don't re-trigger it.
    const observer = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        tagAll();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
