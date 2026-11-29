"use client";

import { useEffect } from "react";

/**
 * Colour-codes the Cannabinoids box under "Lab Results" on every product.
 *
 * Proteus builds that box on THEIR server (product.cannabinoidPanel) and ships it
 * with its own <style> written for a white page — #212529 / #333 / #6c757d text.
 * On our dark skin that came out dark grey on near-black. The readable colours
 * are plain CSS in globals.css (search "Lab Results").
 *
 * CSS alone can't colour each cannabinoid differently, though: every line is the
 * same markup, with the name only in its text —
 *     <div class="cnp-row"><span>CBN</span><b>0.04%</b></div>
 * So this reads that name and tags the line data-cann="thc|cbd|cbg|…", and the
 * CSS colours by the tag. Names it doesn't know get "other" and keep the plain
 * readable colour.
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

/** Tags every untagged heading/line. Already-tagged ones are skipped. */
function tagAll(): void {
  document
    .querySelectorAll<HTMLElement>(".cnp .cnp-head:not([data-cann]), .cnp .cnp-row:not([data-cann])")
    .forEach((el) => {
      el.dataset.cann = kindOf(el.querySelector("span")?.textContent ?? "");
    });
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
