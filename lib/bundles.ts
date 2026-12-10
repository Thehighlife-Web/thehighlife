import { bundleSize, isBundleName } from "./bundle-rules";

/**
 * Bundle deals for the Deals page tile (components/BundleDeals.tsx): every live
 * Proteus deal named "… BUNDLE …" with 2–8 products (lib/bundle-rules.ts), and
 * those products.
 *
 * Same public cart endpoints JSCart itself calls (no key): `action=deals`, then
 * `action=products&coupon=<id>` per bundle — the list a customer sees when they
 * open the deal.
 *
 * Cached in this server process for 5 minutes, like lib/proteus.ts. /deals is
 * force-dynamic, and that turns fetch()'s own caching off (every fetch becomes
 * no-store), so `next: { revalidate }` alone would call Proteus on every page
 * view. These requests come from our server, never from the shop's IP.
 *
 * Never throws: if Proteus is unreachable the page simply has no bundle tiles.
 */
export type BundleItem = {
  id: number;
  name: string;
  imageUrl?: string;
  /** What JSCart's own Add button puts in the cart: the sale price if there is one. */
  cartPrice: number;
  /** cartPrice after the item's own best deal (e.g. "$4 EA", "10% OFF"). */
  dealPrice: number;
  inStock: boolean;
};

export type Bundle = {
  id: number;
  /** The deal's text without its dollar amounts (the tile shows the price beside it). */
  title: string;
  /**
   * What the items come to with each one's own deal: for the Pouch $4 + $4 +
   * $12.60 + $25 = "$45.60". Proteus prices every line by its own deal at
   * checkout (the bundle deal itself, "$45 EA", is per item).
   */
  price: string;
  /** Crossed out beside the price: "VALUE OF $85" in the deal's name, else the shelf total. */
  was?: string;
  items: BundleItem[];
  soldOut: boolean;
};

const BASE = "https://cart.proteus420.com/highlife/api_cart_v2.cfm";
const LOCATION = "accountId=1204&locationId=1";
const TTL_MS = 5 * 60 * 1000;
/** After a failure, try again in a minute rather than on every page view. */
const RETRY_MS = 60 * 1000;
/** A Deals page with more than this many bundles is more than one row of tiles. */
const MAX_BUNDLES = 6;

type RawDeal = { id?: number | string; name?: string; message?: string; type?: string; amount?: number | string; hasProducts?: boolean };
type DealTerms = { type?: string; amount: number };
type RawProduct = {
  id?: number | string;
  name?: string;
  price?: number | string;
  salePrice?: number | string;
  imageUrl?: string;
  inStock?: number | boolean;
  subsOnly?: boolean;
  /** The deals this product is on: just ids here; their terms come from action=deals. */
  coupons?: Array<{ id?: number | string }>;
};

let cache: { at: number; ttl: number; bundles: Bundle[] } | null = null;
let inflight: Promise<Bundle[]> | null = null;

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Proteus ${res.status}`);
  return res.json();
}

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const money = (n: number) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);
const cents = (n: number) => Math.round(n * 100);

/** One unit's price (in cents) under a deal. Buy-X deals (bogx) need more than one, so they don't count. */
function priceUnder(c: number, d: DealTerms): number {
  if (d.amount <= 0) return c;
  if (d.type === "makeamount") return Math.min(c, cents(d.amount));
  if (d.type === "percent" && d.amount < 100) return Math.round((c * (100 - d.amount)) / 100);
  if (d.type === "dollar") return Math.max(0, c - cents(d.amount));
  return c;
}

const VALUE_RE = /\bvalue\s*(?:of\s*)?\$\s*(\d+(?:\.\d{1,2})?)/i;
const DOLLARS_RE = /\$\s*\d+(?:\.\d{1,2})?/g;

/** "VALUE OF $85" in the deal's name: what the store says the bundle is worth. */
function statedValue(...texts: Array<string | undefined>): number {
  for (const t of texts) {
    const m = VALUE_RE.exec(t || "");
    if (m) return num(m[1]);
  }
  return 0;
}

/**
 * The deal's text minus its dollar amounts, which the tile shows as the price:
 * "THE POUCH $45 BUNDLE VALUE OF $85 1 8TH …" → "THE POUCH BUNDLE 1 8TH …".
 */
function cleanTitle(t: string): string {
  const out = t
    .replace(new RegExp(VALUE_RE.source, "gi"), " ")
    .replace(DOLLARS_RE, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—:|,]+|[\s\-–—:|,]+$/g, "");
  return out || t;
}

function toItem(p: RawProduct, terms: Map<number, DealTerms>, bundleId: number): BundleItem | null {
  const id = num(p.id);
  const price = num(p.price);
  const sale = num(p.salePrice);
  if (!id || !p.name || price <= 0) return null;
  // renderProductCard: displayPrice = salePrice || price (member prices aside).
  const cartPrice = sale > 0 ? sale : price;
  let best = cents(cartPrice);
  for (const c of p.coupons ?? []) {
    const d = terms.get(num(c.id));
    if (d && num(c.id) !== bundleId) best = Math.min(best, priceUnder(cents(cartPrice), d));
  }
  return {
    id,
    name: p.name,
    imageUrl: p.imageUrl || undefined,
    cartPrice,
    dealPrice: best / 100,
    inStock: !!Number(p.inStock),
  };
}

async function load(): Promise<Bundle[]> {
  const dealsData = (await getJson(`${BASE}?action=deals&${LOCATION}`)) as { success?: boolean; deals?: RawDeal[] };
  if (!dealsData?.success || !Array.isArray(dealsData.deals)) return [];
  // Every deal's terms, for the items' own deals ("$4 EA", "10% OFF").
  const terms = new Map<number, DealTerms>(
    dealsData.deals.map((d) => [num(d.id), { type: d.type, amount: num(d.amount) }]),
  );
  const candidates = dealsData.deals
    .filter((d) => num(d.id) && d.hasProducts !== false && isBundleName(d.name, d.message))
    .slice(0, MAX_BUNDLES);

  const bundles: Bundle[] = [];
  // One at a time: there are only ever a few, and it's gentler on Proteus.
  for (const d of candidates) {
    const data = (await getJson(
      `${BASE}?action=products&coupon=${num(d.id)}&${LOCATION}&page=1&limit=20`,
    )) as { success?: boolean; products?: RawProduct[] };
    if (!data?.success || !Array.isArray(data.products)) continue;
    // Members-only items can't be added from a button: skip the bundle rather
    // than add part of it.
    if (data.products.some((p) => p.subsOnly)) continue;
    const items = data.products.map((p) => toItem(p, terms, num(d.id)));
    if (items.some((i) => !i) || !bundleSize(items.length)) continue;
    const list = items as BundleItem[];
    const total = list.reduce((s, i) => s + cents(i.dealPrice), 0) / 100;
    const shelf = data.products.reduce((s, p) => s + cents(num(p.price)), 0) / 100;
    const value = statedValue(d.name, d.message) || shelf;
    bundles.push({
      id: num(d.id),
      title: cleanTitle((d.message || d.name || "").trim()),
      price: money(total),
      was: value > total ? money(value) : undefined,
      items: list,
      soldOut: list.some((i) => !i.inStock),
    });
  }
  return bundles;
}

export async function getBundles(): Promise<Bundle[]> {
  if (cache && Date.now() - cache.at < cache.ttl) return cache.bundles;
  if (!inflight) {
    inflight = load()
      .then((bundles) => {
        cache = { at: Date.now(), ttl: TTL_MS, bundles };
        return bundles;
      })
      .catch(() => {
        // Keep showing the last good tiles, if any; ask again in a minute.
        const bundles = cache?.bundles ?? [];
        cache = { at: Date.now(), ttl: RETRY_MS, bundles };
        return bundles;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}
