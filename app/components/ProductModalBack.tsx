"use client";

import { useEffect } from "react";

/**
 * A second "← Back" at the BOTTOM of the product pop-up, so someone who has
 * scrolled down through the description and lab results can leave without
 * scrolling back up to the one in the header (globals.css restyles that × as
 * "← Back").
 *
 * JSCart builds the pop-up itself (#proteus-product-modal, appended to <body>)
 * and rebuilds its contents on every open, so the button is added whenever a
 * pop-up body appears without one. It calls the widget's own public
 * closeProductModal() — exactly what the header button's onclick calls.
 *
 * Zero requests. Mounted once in layout.tsx so it works on every page the cart
 * runs on. Off in stock-Proteus mode (html[data-proteus-stock]).
 */
function addBackButton(): void {
  if (document.documentElement.hasAttribute("data-proteus-stock")) return;
  const body = document.querySelector("#proteus-product-modal .proteus-modal-body");
  if (!body || body.querySelector(":scope > .hl-modal-back")) return;
  // Not while it's still the loading spinner: nothing to scroll past yet.
  if (!body.querySelector(".proteus-product-detail")) return;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "hl-modal-back";
  button.textContent = "← Back";
  button.addEventListener("click", () => window.ProteusWidget?.closeProductModal?.());
  body.appendChild(button);
}

export default function ProductModalBack() {
  useEffect(() => {
    addBackButton();
    let queued = false;
    // childList only; our own insert settles after one more pass (it's found).
    const observer = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        addBackButton();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
