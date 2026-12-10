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
  inStock: boolean;
};

export type Bundle = {
  id: number;
  /** The deal's own text, as JSCart shows it on the deal's page. */
  title: string;
  /** "$45" for a make-amount deal; none for other deal types. */
  badge?: string;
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
type RawProduct = {
  id?: number | string;
  name?: string;
  price?: number | string;
  salePrice?: number | string;
  imageUrl?: string;
  inStock?: number | boolean;
  subsOnly?: boolean;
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

function toItem(p: RawProduct): BundleItem | null {
  const id = num(p.id);
  const price = num(p.price);
  const sale = num(p.salePrice);
  if (!id || !p.name || price <= 0) return null;
  return {
    id,
    name: p.name,
    imageUrl: p.imageUrl || undefined,
    // renderProductCard: displayPrice = salePrice || price (member prices aside).
    cartPrice: sale > 0 ? sale : price,
    inStock: !!Number(p.inStock),
  };
}

async function load(): Promise<Bundle[]> {
  const dealsData = (await getJson(`${BASE}?action=deals&${LOCATION}`)) as { success?: boolean; deals?: RawDeal[] };
  if (!dealsData?.success || !Array.isArray(dealsData.deals)) return [];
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
    const items = data.products.map(toItem);
    if (items.some((i) => !i) || !bundleSize(items.length)) continue;
    const amount = num(d.amount);
    bundles.push({
      id: num(d.id),
      title: (d.message || d.name || "").trim(),
      badge: d.type === "makeamount" && amount > 0 ? money(amount) : undefined,
      items: items as BundleItem[],
      soldOut: items.some((i) => !i!.inStock),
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
