"use client";

import { useEffect } from "react";
import { cardParts, labFigure } from "@/lib/cardParts";

/**
 * Product cards that all read the same way: brand, name, "Flower · 3.5g · Hybrid",
 * THC / CBD, then the price (/menu, the homepage row and the kiosk).
 *
 * JSCart prints the raw Proteus name ("Nick's Micro Garden | Flower | 3.5g | Lemon
 * Cherry Gelato"). This adds one block to the card with that name split into its
 * parts (lib/cardParts.ts) and marks the card `hl-card`; globals.css ("Product
 * cards") then hides the raw name and tags and lines everything up.
 *
 * Nothing of JSCart's is removed or rewritten: the price, the % OFF badge and deal
 * tag (ProteusCouponPrice), the stock note (ProteusStockLimit), the ♥ and Add stay
 * the elements they were, only placed with CSS. If this fails, the card simply
 * looks the way JSCart drew it.
 *
 * Brand and strain type come from responses the shop already downloads — no
 * requests of its own. The menu's category rows send only a brand id (its name is
 * in the filters response) and no strain type, so there the strain shows only when
 * the name says it.
 */
const CARD = "hl-card";
const HEAD = "hl-cardhead";
/** What the block was drawn from, so an unchanged card is left alone. */
const DRAWN = "data-hl-drawn";

type Known = { brand?: string; brandId?: number; dominance?: string };
type ApiProduct = { id?: unknown; brand?: unknown; brandId?: unknown; dominance?: unknown };
type ApiPayload = {
  products?: ApiProduct[];
  product?: ApiProduct;
  categories?: { products?: ApiProduct[] }[];
  brands?: { id?: unknown; name?: unknown }[];
};
type PatchedFetch = typeof window.fetch & { __hlCardsPatched?: boolean };

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function line(className: string, content: string | Node[]): HTMLElement {
  const el = document.createElement("span");
  el.className = className;
  if (typeof content === "string") el.textContent = content;
  else el.append(...content);
  return el;
}

export default function ProductCards() {
  useEffect(() => {
    const known = new Map<number, Known>();
    const brandNames = new Map<number, string>();

    const paintCard = (card: Element) => {
      const nameEl = card.querySelector(".proteus-product-name");
      const name = nameEl?.textContent?.trim();
      if (!nameEl || !name) return;
      const info = known.get(Number(card.querySelector<HTMLElement>(".proteus-wishlist-btn")?.dataset.pid));
      const brand = info?.brand || brandNames.get(info?.brandId ?? NaN) || "";
      const tags = Array.from(card.querySelectorAll(".proteus-product-tag:not(.proteus-product-tag-dominance)"), (t) =>
        (t.textContent ?? "").trim(),
      );
      const from = [name, brand, info?.dominance ?? "", ...tags].join("\n");
      const old = card.querySelector(`.${HEAD}`);
      if (old?.getAttribute(DRAWN) === from) return;

      const parts = cardParts(name, brand, info?.dominance);
      const figures = tags.map((t) => labFigure(t, name)).filter((f) => f !== null);
      const head = document.createElement("div");
      head.className = HEAD;
      head.setAttribute(DRAWN, from);
      head.append(
        line("hl-card-brand", parts.brand),
        line("hl-card-name", parts.title),
        line("hl-card-line", [...parts.details, parts.strain].filter(Boolean).join(" · ")),
        line(
          "hl-card-line hl-card-lab",
          figures.map(([label, value]) => {
            const figure = line("", `${label} `);
            figure.append(Object.assign(document.createElement("b"), { textContent: value }));
            return figure;
          }),
        ),
      );
      if (old) old.replaceWith(head);
      else nameEl.after(head);
      card.classList.add(CARD);
    };

    const paint = () => {
      document.querySelectorAll("#proteus_shop .proteus-product-card").forEach((card) => {
        try {
          paintCard(card);
        } catch {
          /* this card keeps JSCart's own look */
        }
      });
    };

    const remember = (data: ApiPayload | null) => {
      for (const b of Array.isArray(data?.brands) ? data.brands : []) {
        const id = Number(b?.id);
        if (id > 0 && text(b?.name)) brandNames.set(id, text(b.name));
      }
      const products = Array.isArray(data?.products)
        ? data.products
        : data?.product
          ? [data.product]
          : (Array.isArray(data?.categories) ? data.categories : []).flatMap((c) =>
              Array.isArray(c?.products) ? c.products : [],
            );
      for (const p of products) {
        const id = Number(p?.id);
        if (!Number.isFinite(id)) continue;
        // The rows leave brand and strain out: keep what a fuller response said.
        const before = known.get(id);
        known.set(id, {
          brand: text(p.brand) || before?.brand,
          brandId: Number(p.brandId) || before?.brandId,
          dominance: text(p.dominance) || before?.dominance,
        });
      }
      paint();
    };

    const original = window.fetch as PatchedFetch;
    let patched: PatchedFetch | null = null;
    if (!original.__hlCardsPatched) {
      patched = ((input: RequestInfo | URL, init?: RequestInit) => {
        const out = original(input, init);
        try {
          const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
          if (/api_cart_v2\.cfm/i.test(url) && /action=(products?|products_by_category|filters)(&|$)/i.test(url)) {
            out
              .then((res) => (res.ok ? res.clone().json() : null))
              .then(remember)
              .catch(() => {
                /* the names alone still make a good card */
              });
          }
        } catch {
          /* never the reason the menu fails to load */
        }
        return out;
      }) as PatchedFetch;
      patched.__hlCardsPatched = true;
      window.fetch = patched;
    }

    // JSCart redraws its cards on every category, search, sort and page. The
    // observer runs before the browser paints, so the raw name never flashes; our
    // own insert causes one more pass, which finds every card drawn and stops.
    const observer = new MutationObserver(paint);
    const shop = document.getElementById("proteus_shop");
    if (shop) observer.observe(shop, { childList: true, subtree: true });
    paint();

    return () => {
      observer.disconnect();
      if (patched && window.fetch === patched) window.fetch = original;
      document.querySelectorAll(`.${HEAD}`).forEach((el) => el.remove());
      document.querySelectorAll(`.${CARD}`).forEach((el) => el.classList.remove(CARD));
    };
  }, []);

  return null;
}
