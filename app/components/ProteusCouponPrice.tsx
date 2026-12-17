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
 * ── EVERY DISCOUNT SAYS HOW MUCH ─────────────────────────────────────────────
 * Wherever a card or the pop-up shows one price struck through and a lower one
 * beside it, a small "30% OFF" badge says how much that is — whatever made it:
 *  - our coupon price from a PERCENT deal: the deal's own figure, exactly;
 *  - our coupon price from a $-off or set-price deal, JSCart's own sale price
 *    (a markdown on the SKU), or a member price: worked out from the two prices
 *    shown, in whole percents, rounded DOWN (unless within 0.15 of the next
 *    whole number — cents rounding), so it never claims more than the real cut.
 * In the pop-up only for products with one price: on size / weight pickers
 * JSCart changes the price but leaves the struck one as it was, so a percent
 * between the two would be wrong.
 *
 * ── THE MENU'S CATEGORY ROWS ─────────────────────────────────────────────────
 * The menu's front page (a row per category) comes from
 * `action=products_by_category`, and Proteus sends those products with EMPTY
 * coupons. So which deal each one is in comes from OUR /api/deal-map instead
 * (built every 15 minutes from the full category lists — see that route). A
 * product's own coupons, when a response carries them, always win over the map.
 *
 * ── MULTI-BUY DEALS GET A TAG ────────────────────────────────────────────────
 * B1G1 / "2 for $50" (type bogx) have no one price, so the card gets a small
 * "DEAL" tag with the deal's name as the store typed it in Proteus (Proteus's own
 * short label says "B1G1" even for "2 FOR $50", so it can't be used). Not drawn
 * when JSCart's own coupon banner is on the card (the store's "show discounts on
 * products" setting), so the two never double up.
 *
 * Requests: one `action=deals` from the browser (as before), and one call each
 * to OUR /api/storewide-deal and /api/deal-map. No extra Proteus calls from the
 * shopper's browser.
 */

type Deal = { id: number; type?: string; amount?: number; name?: string; message?: string };
type PriceDeal = { type: "percent" | "makeamount" | "dollar"; amount: number };
type Row = { price: number; hasSale: boolean; member: boolean; couponIds: number[] };
type PatchedFetch = typeof fetch & { __hlCouponPricePatched?: true };
/** The price one item comes to, and the percent off when a percent deal set it. */
type Priced = { price: number; percent: number | null };

const MARK = "hl-cpnprice";
/** Marks a price block we have rewritten (value: the price we printed). */
const DONE = "data-hl-cpn";
/** The "30% OFF" badge beside a discounted price. */
const PCT = "hl-pctoff";
const WAS_PRICE = "data-hl-cpn-shelf";
/** On a pop-up price we rewrote: the text JSCart had put there. */
const ORIGINAL_TEXT = "data-hl-cpn-text";
const DEALS_URL =
  "https://cart.proteus420.com/highlife/api_cart_v2.cfm?action=deals&accountId=1204&locationId=1";
const STOREWIDE_URL = "/api/storewide-deal";
const DEALMAP_URL = "/api/deal-map";
/** The multi-buy deal tag we add to a card, and the text it was drawn with. */
const TAG = "hl-dealtag";
const TAG_TEXT = "data-hl-dealtag";
/** Size / weight / variant pickers in the pop-up: no single price to discount. */
const TIERED = ".proteus-weight-btn, .proteus-option-btn, .proteus-variant-item, .proteus-variant-btn";

const money = (n: number) => `$${n.toFixed(2)}`;
/** 30 -> "30% OFF", 12.5 -> "12.5% OFF". */
const pctOff = (n: number) => `${Number.isInteger(n) ? n : Number(n.toFixed(1))}% OFF`;
/** The first dollar figure in an element's text ("From $1,240.50" -> 1240.5). */
const priceIn = (el: Element | null | undefined): number | null => {
  const m = el?.textContent?.replace(/,/g, "").match(/\$\s*(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : null;
};

/** What the badge says for a struck price and the price now: the deal's own
 *  percent when a percent deal set it, else worked out from the two — a whole
 *  percent when within 0.15 of one (cents rounding), an exact half as such
 *  ($40 -> $35 is 12.5%), otherwise rounded DOWN, so it never claims noticeably
 *  more than the real cut. null: no badge. */
function badgeText(was: number | null, now: number | null, exact: number | null): string | null {
  if (exact != null) return pctOff(exact);
  if (was == null || now == null || !(was > 0) || !(now >= 0) || !(now < was)) return null;
  const p = ((was - now) / was) * 100;
  const whole = Math.round(p);
  const half = Math.round(p * 2) / 2;
  const shown = Math.abs(p - whole) < 0.15 ? whole : Math.abs(p - half) < 0.02 ? half : Math.floor(p);
  return shown >= 1 && shown < 100 ? pctOff(shown) : null;
}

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
    /** product id -> its coupon ids, from /api/deal-map (for the category rows) */
    const dealMap = new Map<number, number[]>();
    /** multi-buy (bogx) coupon id -> the deal's name, for the card tag */
    const tagById = new Map<number, string>();

    /** A product's coupons: its own when a response carried them, else the map's. */
    const couponsOf = (id: number): number[] => {
      const own = rows.get(id)?.couponIds;
      return own && own.length > 0 ? own : (dealMap.get(id) ?? []);
    };

    /** The multi-buy deal to name on this product's card, if it has one. */
    const tagFor = (id: number): string | null => {
      for (const c of couponsOf(id)) {
        const label = tagById.get(c);
        if (label) return label;
      }
      return null;
    };

    /** What one of this product costs after its deal (and the % off, for a
     *  percent deal), or null for "say nothing". */
    const priceFor = (id: number): Priced | null => {
      const row = rows.get(id);
      if (!row || row.hasSale || row.member || !(row.price > 0)) return null;
      let priced = false;
      let best: Priced | null = null;
      for (const c of couponsOf(id)) {
        const d = priceById.get(c);
        if (!d) continue;
        priced = true;
        const p = dealPrice(row.price, d);
        if (p != null && (best == null || p < best.price))
          best = { price: p, percent: d.type === "percent" ? d.amount : null };
      }
      if (priced) return best;
      // Only a B1G1-type coupon (or none): one item alone gets the store-wide %.
      if (storewide?.ids.has(id)) {
        const p = dealPrice(row.price, { type: "percent", amount: storewide.percent });
        return p == null ? null : { price: p, percent: storewide.percent };
      }
      return null;
    };

    /** The "% OFF" badge in a price block: drawn (by `place`), updated or taken
     *  away. It carries MARK too, so undoing our price takes it with it and it
     *  is redrawn after the new price, in the right place. */
    const setBadge = (scope: Element, text: string | null, place: (b: HTMLElement) => void) => {
      const have = scope.querySelector<HTMLElement>(`.${PCT}`);
      if (!text) {
        have?.remove();
        return;
      }
      if (have) {
        if (have.textContent !== text) have.textContent = text;
        return;
      }
      const b = document.createElement("span");
      b.className = `${PCT} ${MARK}`;
      b.textContent = text;
      place(b);
    };

    const cardId = (card: Element): number | null => {
      const nav = card.querySelector('[onclick*="_cardNav"]');
      const m = nav?.getAttribute("onclick")?.match(/_cardNav\(event,\s*(\d+)\)/);
      return m ? Number(m[1]) : null;
    };

    // ── product cards ──────────────────────────────────────────────────────────
    /** Put a card back the way JSCart drew it. */
    const undoCard = (host: Element) => {
      host.querySelectorAll(`.${MARK}`).forEach((el) => el.remove());
      host.querySelectorAll(`[${WAS_PRICE}]`).forEach((el) => {
        el.classList.remove("proteus-price-original");
        el.removeAttribute(WAS_PRICE);
      });
      host.removeAttribute(DONE);
    };

    /** The multi-buy tag under the card's price: drawn, updated or taken away. */
    const paintTag = (card: Element, id: number | null) => {
      const have = card.querySelector<HTMLElement>(`.${TAG}`);
      // JSCart's own coupon banner already says it: don't double up.
      const label = id === null || card.querySelector(".proteus-coupon-banner") ? null : tagFor(id);
      if (!label) {
        have?.remove();
        return;
      }
      if (have?.getAttribute(TAG_TEXT) === label) return; // already drawn
      const anchor = card.querySelector(".proteus-product-price");
      if (!anchor) return;
      const tag = have ?? document.createElement("span");
      tag.className = TAG;
      tag.setAttribute(TAG_TEXT, label);
      tag.title = label;
      // The inner span does the two-line cut; on the padded outer box a third
      // line would peek through the padding.
      const inner = document.createElement("span");
      inner.append(Object.assign(document.createElement("b"), { textContent: "Deal" }), ` ${label}`);
      tag.replaceChildren(inner);
      if (!have) anchor.after(tag);
    };

    /** Our coupon price on one card: drawn, kept or taken away. Returns the
     *  deal when the card shows it. */
    const paintCardPrice = (host: Element, id: number | null): Priced | null => {
      // "View Options" means there is no one price on the card.
      const tiered = !!host.querySelector(".proteus-price-view-options");
      const deal = id === null || tiered ? null : priceFor(id);
      if (deal == null) {
        if (host.hasAttribute(DONE)) undoCard(host);
        return null;
      }

      const text = money(deal.price);
      if (host.getAttribute(DONE) === text) return deal; // already drawn
      undoCard(host); // a different price: rebuild from clean

      // Strike the shelf price and put the deal price beside it, using JSCart's
      // OWN classes — .proteus-price-original and .proteus-price-sale — so this
      // is identical to a real markdown rather than a lookalike.
      const shelf = [...host.children].find(
        (el) => !el.classList.contains(MARK) && /\$/.test(el.textContent ?? ""),
      );
      if (!shelf) return null;
      shelf.classList.add("proteus-price-original");
      shelf.setAttribute(WAS_PRICE, "");

      const sale = document.createElement("span");
      sale.className = `proteus-price-sale ${MARK}`;
      sale.textContent = text;
      host.appendChild(sale);
      host.setAttribute(DONE, text);
      return deal;
    };

    const paintCards = () => {
      const shop = document.getElementById("proteus_shop");
      if (!shop) return;
      shop.querySelectorAll(".proteus-product-card").forEach((card) => {
        const host = card.querySelector(".proteus-product-price-value");
        if (!host) return;

        const id = cardId(card);
        paintTag(card, id);
        const deal = paintCardPrice(host, id);
        // Whatever discount the card now shows — our coupon price, JSCart's own
        // sale price or a member price — says how much it is.
        const was = priceIn(host.querySelector(".proteus-price-original"));
        const now = priceIn(host.querySelector(".proteus-price-sale, .proteus-member-price-value"));
        setBadge(host, badgeText(was, now, deal?.percent ?? null), (b) => host.appendChild(b));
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
      section.querySelectorAll(`.${MARK}`).forEach((el) => el.remove());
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

    /** Our coupon price in one pop-up: drawn, kept or taken away. Returns the
     *  deal when the pop-up shows it. */
    const paintDetailPrice = (
      section: Element,
      price: HTMLElement,
      id: number | null,
      tiered: boolean,
    ): Priced | null => {
      // JSCart's own sale price (an original-price span that isn't ours), size
      // buttons, or a "From $…" price: leave it exactly as JSCart drew it.
      const jscartSale = !!section.querySelector(`.proteus-original-price:not(.${MARK})`);
      const deal = id === null || jscartSale || tiered ? null : priceFor(id);
      if (deal == null) {
        if (section.hasAttribute(DONE)) undoDetail(section, price);
        return null;
      }

      const text = money(deal.price);
      if (section.getAttribute(DONE) === text) return deal; // already drawn
      const row = rows.get(id as number);
      if (!row) return null;

      section.querySelectorAll(`.${MARK}`).forEach((el) => el.remove());
      const was = document.createElement("span");
      was.className = `proteus-original-price ${MARK}`;
      was.textContent = money(row.price);
      price.before(was);
      if (!price.hasAttribute(ORIGINAL_TEXT)) price.setAttribute(ORIGINAL_TEXT, price.textContent ?? "");
      price.textContent = text;
      price.classList.add("proteus-sale-price");
      section.setAttribute(DONE, text);
      setSticky(text);
      return deal;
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
        const tiered =
          !!detail.querySelector(TIERED) ||
          /^\s*from\b/i.test(price.getAttribute(ORIGINAL_TEXT) ?? price.textContent ?? "");
        const deal = paintDetailPrice(section, price, id, tiered);
        // Whatever discount the pop-up shows — our coupon price or JSCart's own
        // sale price — says how much it is. Not with size pickers: JSCart changes
        // the price on a pick but leaves the struck one as it was.
        const text = tiered
          ? null
          : badgeText(priceIn(section.querySelector(".proteus-original-price")), priceIn(price), deal?.percent ?? null);
        setBadge(section, text, (b) => price.after(b));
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
        // Multi-buy deals: no one price, so the card names the deal instead.
        for (const d of list) {
          const label = `${d?.message ?? ""}`.trim() || `${d?.name ?? ""}`.trim();
          if (d?.type === "bogx" && label) tagById.set(Number(d.id), label);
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

    // Which deal each product is in, for the category rows whose products arrive
    // with no coupons (from our server, cached there for 15 minutes — see
    // app/api/deal-map/route.ts).
    fetch(DEALMAP_URL)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { coupons?: Record<string, unknown> } | null) => {
        if (cancelled || !data?.coupons || typeof data.coupons !== "object") return;
        for (const [cid, ids] of Object.entries(data.coupons)) {
          const coupon = Number(cid);
          if (!Number.isFinite(coupon) || !Array.isArray(ids)) continue;
          for (const raw of ids) {
            const pid = Number(raw);
            if (!Number.isFinite(pid)) continue;
            const list = dealMap.get(pid);
            if (list) {
              if (!list.includes(coupon)) list.push(coupon);
            } else dealMap.set(pid, [coupon]);
          }
        }
        paint();
      })
      .catch(() => {
        /* no map: the rows simply show shelf prices, as before */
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
          if (/api_cart_v2\.cfm/i.test(url) && /action=(products?|products_by_category)(&|$)/i.test(url)) {
            out
              .then((res) => (res.ok ? res.clone().json() : null))
              .then((data) => {
                // products / product, or the menu's category rows
                // ({ categories: [{ products: [...] }] }).
                const list = Array.isArray(data?.products)
                  ? data.products
                  : data?.product
                    ? [data.product]
                    : Array.isArray(data?.categories)
                      ? data.categories.flatMap((c: { products?: unknown }) =>
                          Array.isArray(c?.products) ? c.products : [],
                        )
                      : [];
                for (const p of list) {
                  const id = Number(p?.id);
                  if (!Number.isFinite(id)) continue;
                  const sale = Number(p?.salePrice);
                  const couponIds: number[] = Array.isArray(p?.coupons)
                    ? p.coupons.map((c: { id?: number }) => Number(c?.id)).filter(Number.isFinite)
                    : [];
                  // The rows send no coupons: don't let them wipe out coupons a
                  // products response already told us about.
                  const known = rows.get(id);
                  rows.set(id, {
                    price: Number(p?.price),
                    hasSale: Number.isFinite(sale) && sale > 0,
                    member: p?.hasCustomerPrice === true,
                    couponIds: couponIds.length > 0 ? couponIds : (known?.couponIds ?? []),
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
      document.querySelectorAll(`.${TAG}, .${PCT}`).forEach((el) => el.remove());
      document.querySelectorAll(`.proteus-detail-price-section[${DONE}]`).forEach((el) =>
        undoDetail(el, el.querySelector<HTMLElement>(".proteus-detail-price")),
      );
    };
  }, []);

  return null;
}
