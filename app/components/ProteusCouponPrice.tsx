"use client";

import { useEffect } from "react";

/**
 * Shows what a coupon actually brings a product down to — on the product card AND
 * in the product pop-up / product page — instead of leaving the customer to find
 * out at checkout.
 *
 * Proteus attaches coupons to products, but JSCart only ever prints the shelf
 * price. A markdown typed onto the SKU shows as a sale price; a 30% off COUPON
 * shows as nothing at all until the checkout screen applies it. So "ALL FIND
 * PRODUCTS 30% OFF" was invisible on a $186 eighth-ounce.
 *
 * ── WHERE THE NUMBER COMES FROM ──────────────────────────────────────────────
 * Not from parsing the badge. The products response only carries a coupon's id
 * and a display string ("30% OFF", "B1G1", "$4 EA"), but `action=deals` carries
 * the same coupons STRUCTURED:
 *     { id: 176, type: "percent",    amount: 30 }   → 30% off
 *     { id: 329, type: "makeamount", amount: 4 }    → $4.00 each
 *     { id: 324, type: "dollar",     amount: 20 }   → $20 off
 * So the coupon id on the product joins to the deal, and `amount` is the real
 * figure the store typed into Proteus.
 *
 * ⚠️ B1G1 / "2 for $50" (type bogx) have no single adjusted unit price, so a
 * product whose only coupon is one of those gets no price from it. BUT if that
 * product is also in the store-wide percent deal ("10% off the whole store"),
 * one of it on its own rings up at that percent — so that's what the card shows.
 * Proteus lists only ONE coupon per product (the B1G1), so which products are in
 * the store-wide deal comes from /api/storewide-deal: our server fetches that
 * list every 15 minutes and serves just the ids. (A product carrying a different
 * PERCENT coupon is excluded from the store-wide deal, and shows its own.)
 *
 * ── THE RULES THAT KEEP IT HONEST ────────────────────────────────────────────
 *  1. NOTHING IS SHOWN IF THE PRODUCT ALREADY HAS A SALE PRICE. Proteus often
 *     sends the deal itself as the sale price (Real Life Botanicals' "$25 8th"
 *     arrives as salePrice 25). Applying the coupon again would quote a price
 *     nobody will honour.
 *  2. Member pricing (hasCustomerPrice) is left alone — that's its own price.
 *  3. Products with sizes / weights / variants are left alone: there is no one
 *     price to take the deal off.
 *  4. Only a LOWER price is shown ($4 each on a $3 item shows nothing).
 *  5. The cart genuinely still shows full price until checkout applies the
 *     coupon (Proteus's own validate_cart reprices to shelf). The pop-up's own
 *     "Available Savings … Final price shown at checkout" says so.
 *
 * Add-to-cart data is never touched — only what's printed.
 *
 * Requests: one `action=deals` from the browser (as before) and one call to OUR
 * /api/storewide-deal. No extra Proteus calls from the shopper's browser.
 */

type Deal = { id: number; type?: string; amount?: number; name?: string };
type PriceDeal = { type: "percent" | "makeamount" | "dollar"; amount: number };
type Row = { price: number; hasSale: boolean; member: boolean; couponIds: number[] };
type PatchedFetch = typeof fetch & { __hlCouponPricePatched?: true };

const MARK = "hl-cpnprice";
/** Marks a price block we have rewritten (value: the price we printed). */
const DONE = "data-hl-cpn";
const WAS_PRICE = "data-hl-cpn-shelf";
/** On a pop-up price we rewrote: the text JSCart had put there. */
const ORIGINAL_TEXT = "data-hl-cpn-text";
const DEALS_URL =
  "https://cart.proteus420.com/highlife/api_cart_v2.cfm?action=deals&accountId=1204&locationId=1";
const STOREWIDE_URL = "/api/storewide-deal";
/** Size / weight / variant pickers in the pop-up: no single price to discount. */
const TIERED = ".proteus-weight-btn, .proteus-option-btn, .proteus-variant-item, .proteus-variant-btn";

const money = (n: number) => `$${n.toFixed(2)}`;

function dealPrice(price: number, d: PriceDeal): number | null {
  const raw =
    d.type === "percent" ? price * (1 - d.amount / 100) : d.type === "dollar" ? price - d.amount : d.amount;
  const out = Math.round(raw * 100) / 100;
  return out > 0 && out < price - 0.004 ? out : null;
}

export default function ProteusCouponPrice() {
  useEffect(() => {
    /** coupon id -> the deal, for the types that give one-item prices */
    const priceById = new Map<number, PriceDeal>();
    /** product id -> what we need to decide and to compute */
    const rows = new Map<number, Row>();
    /** the store-wide percent deal and the products in it */
    let storewide: { percent: number; ids: Set<number> } | null = null;

    /** What one of this product costs after its deal, or null for "say nothing". */
    const priceFor = (id: number): number | null => {
      const row = rows.get(id);
      if (!row || row.hasSale || row.member || !(row.price > 0)) return null;
      let priced = false;
      let best: number | null = null;
      for (const c of row.couponIds) {
        const d = priceById.get(c);
        if (!d) continue;
        priced = true;
        const p = dealPrice(row.price, d);
        if (p != null && (best == null || p < best)) best = p;
      }
      if (priced) return best;
      // Only a B1G1-type coupon (or none): one item alone gets the store-wide %.
      if (storewide?.ids.has(id)) return dealPrice(row.price, { type: "percent", amount: storewide.percent });
      return null;
    };

    const cardId = (card: Element): number | null => {
      const nav = card.querySelector('[onclick*="_cardNav"]');
      const m = nav?.getAttribute("onclick")?.match(/_cardNav\(event,\s*(\d+)\)/);
      return m ? Number(m[1]) : null;
    };

    // ── product cards ──────────────────────────────────────────────────────────
    /** Put a card back the way JSCart drew it. */
    const undoCard = (host: Element) => {
      host.querySelector(`.${MARK}`)?.remove();
      host.querySelectorAll(`[${WAS_PRICE}]`).forEach((el) => {
        el.classList.remove("proteus-price-original");
        el.removeAttribute(WAS_PRICE);
      });
      host.removeAttribute(DONE);
    };

    const paintCards = () => {
      const shop = document.getElementById("proteus_shop");
      if (!shop) return;
      shop.querySelectorAll(".proteus-product-card").forEach((card) => {
        const host = card.querySelector(".proteus-product-price-value");
        if (!host) return;

        const id = cardId(card);
        // "View Options" means there is no one price on the card.
        const tiered = !!host.querySelector(".proteus-price-view-options");
        const deal = id === null || tiered ? null : priceFor(id);
        if (deal == null) {
          if (host.hasAttribute(DONE)) undoCard(host);
          return;
        }

        const text = money(deal);
        if (host.getAttribute(DONE) === text) return; // already drawn
        undoCard(host); // a different price: rebuild from clean

        // Strike the shelf price and put the deal price beside it, using JSCart's
        // OWN classes — .proteus-price-original and .proteus-price-sale — so this
        // is identical to a real markdown rather than a lookalike.
        const shelf = [...host.children].find(
          (el) => !el.classList.contains(MARK) && /\$/.test(el.textContent ?? ""),
        );
        if (!shelf) return;
        shelf.classList.add("proteus-price-original");
        shelf.setAttribute(WAS_PRICE, "");

        const sale = document.createElement("span");
        sale.className = `proteus-price-sale ${MARK}`;
        sale.textContent = text;
        host.appendChild(sale);
        host.setAttribute(DONE, text);
      });
    };

    // ── product pop-up / product page ──────────────────────────────────────────
    // JSCart draws the price as [.proteus-original-price] + #proteus-display-price
    // (.proteus-detail-price, + .proteus-sale-price when on sale). A deal is drawn
    // the same way: the shelf price struck in front, the deal price in the big
    // slot. The phone's sticky add-to-cart bar (#proteus-sticky-price) follows.
    const setSticky = (text: string | null) => {
      const sticky = document.getElementById("proteus-sticky-price");
      if (!sticky) return;
      if (text == null) {
        const was = sticky.getAttribute(ORIGINAL_TEXT);
        if (was != null) {
          sticky.textContent = was;
          sticky.removeAttribute(ORIGINAL_TEXT);
        }
        return;
      }
      if (!sticky.hasAttribute(ORIGINAL_TEXT)) sticky.setAttribute(ORIGINAL_TEXT, sticky.textContent ?? "");
      if (sticky.textContent !== text) sticky.textContent = text;
    };

    const undoDetail = (section: Element, price: HTMLElement | null) => {
      section.querySelector(`.${MARK}`)?.remove();
      if (price) {
        const was = price.getAttribute(ORIGINAL_TEXT);
        if (was != null) {
          price.textContent = was;
          price.removeAttribute(ORIGINAL_TEXT);
          price.classList.remove("proteus-sale-price");
        }
      }
      section.removeAttribute(DONE);
      setSticky(null);
    };

    const paintDetails = () => {
      document.querySelectorAll(".proteus-product-detail").forEach((detail) => {
        const section = detail.querySelector(".proteus-detail-price-section");
        const price = section?.querySelector<HTMLElement>(".proteus-detail-price") ?? null;
        if (!section || !price) return;

        const m = detail
          .querySelector(".proteus-detail-share-corner")
          ?.getAttribute("onclick")
          ?.match(/shareProduct\((\d+)/);
        const id = m ? Number(m[1]) : null;
        // JSCart's own sale price (an original-price span that isn't ours), size
        // buttons, or a "From $…" price: leave it exactly as JSCart drew it.
        const jscartSale = !!section.querySelector(`.proteus-original-price:not(.${MARK})`);
        const tiered =
          !!detail.querySelector(TIERED) ||
          /^\s*from\b/i.test(price.getAttribute(ORIGINAL_TEXT) ?? price.textContent ?? "");
        const deal = id === null || jscartSale || tiered ? null : priceFor(id);
        if (deal == null) {
          if (section.hasAttribute(DONE)) undoDetail(section, price);
          return;
        }

        const text = money(deal);
        if (section.getAttribute(DONE) === text) return; // already drawn
        const row = rows.get(id as number);
        if (!row) return;

        section.querySelector(`.${MARK}`)?.remove();
        const was = document.createElement("span");
        was.className = `proteus-original-price ${MARK}`;
        was.textContent = money(row.price);
        price.before(was);
        if (!price.hasAttribute(ORIGINAL_TEXT)) price.setAttribute(ORIGINAL_TEXT, price.textContent ?? "");
        price.textContent = text;
        price.classList.add("proteus-sale-price");
        section.setAttribute(DONE, text);
        setSticky(text);
      });
    };

    const paint = () => {
      paintCards();
      paintDetails();
    };

    // The structured coupon figures. Fetched here rather than waiting for the
    // widget to ask, so the price can appear on the first grid it draws.
    let cancelled = false;
    fetch(DEALS_URL)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        const list: Deal[] = Array.isArray(data) ? data : (data?.deals ?? []);
        for (const d of list) {
          const amount = Number(d?.amount);
          const type = d?.type;
          if (!Number.isFinite(amount) || amount <= 0) continue;
          if (type === "percent" && amount < 100) priceById.set(Number(d.id), { type, amount });
          else if (type === "makeamount" || type === "dollar") priceById.set(Number(d.id), { type, amount });
        }
        paint();
      })
      .catch(() => {
        /* no figures, no claim: the cards simply stay as they are */
      });

    // Which products are in the store-wide % deal (from our server, cached there
    // for 15 minutes — see app/api/storewide-deal/route.ts).
    fetch(STOREWIDE_URL)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { percent?: number; ids?: unknown[] } | null) => {
        if (cancelled) return;
        const percent = Number(data?.percent);
        if (!(percent > 0 && percent < 100) || !Array.isArray(data?.ids) || data.ids.length === 0) return;
        storewide = { percent, ids: new Set(data.ids.map(Number).filter(Number.isFinite)) };
        paint();
      })
      .catch(() => {
        /* B1G1 items just show no single-item price */
      });

    // Watch the products responses for which product carries which coupon, and
    // for the two things that veto a claim: a sale price and member pricing.
    const original = window.fetch as PatchedFetch;
    let patched: PatchedFetch | null = null;
    if (!original.__hlCouponPricePatched) {
      patched = ((input: RequestInfo | URL, init?: RequestInit) => {
        const out = original(input, init);
        try {
          const url =
            typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
          if (/api_cart_v2\.cfm/i.test(url) && /action=products?(&|$)/i.test(url)) {
            out
              .then((res) => (res.ok ? res.clone().json() : null))
              .then((data) => {
                const list = Array.isArray(data?.products)
                  ? data.products
                  : data?.product
                    ? [data.product]
                    : [];
                for (const p of list) {
                  const id = Number(p?.id);
                  if (!Number.isFinite(id)) continue;
                  const sale = Number(p?.salePrice);
                  rows.set(id, {
                    price: Number(p?.price),
                    hasSale: Number.isFinite(sale) && sale > 0,
                    member: p?.hasCustomerPrice === true,
                    couponIds: Array.isArray(p?.coupons)
                      ? p.coupons.map((c: { id?: number }) => Number(c?.id))
                      : [],
                  });
                }
                paint();
              })
              .catch(() => {
                /* a price note must never be why the menu fails to load */
              });
          }
        } catch {
          /* ditto */
        }
        return out;
      }) as PatchedFetch;
      patched.__hlCouponPricePatched = true;
      window.fetch = patched;
    }

    // The widget rebuilds its grid on every filter, sort and page. Synchronous,
    // so a rebuilt card never paints without its price first.
    let shopObserver: MutationObserver | null = null;
    let tries = 0;
    const watch = () => {
      const shop = document.getElementById("proteus_shop");
      if (!shop) {
        if (tries++ < 120) setTimeout(watch, 250);
        return;
      }
      shopObserver = new MutationObserver(paintCards);
      shopObserver.observe(shop, { childList: true, subtree: true });
      paint();
    };
    watch();

    // The pop-up (#proteus-product-modal) and the sticky add-to-cart bar are
    // appended to <body>, outside the shop. Batched to one pass per frame; our own
    // writes cause one more pass, which finds everything already drawn and stops.
    let queued = false;
    const bodyObserver = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        paintDetails();
      });
    });
    bodyObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      cancelled = true;
      shopObserver?.disconnect();
      bodyObserver.disconnect();
      if (patched && window.fetch === patched) window.fetch = original;
      document.querySelectorAll(`.proteus-product-price-value[${DONE}]`).forEach((el) => undoCard(el));
      document.querySelectorAll(`.proteus-detail-price-section[${DONE}]`).forEach((el) =>
        undoDetail(el, el.querySelector<HTMLElement>(".proteus-detail-price")),
      );
    };
  }, []);

  return null;
}
