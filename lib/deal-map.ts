/**
 * Builds the product → deal map served by app/api/deal-map/route.ts (read the
 * notes there first: why it exists, and the Proteus rate-limit rules it keeps).
 *
 * Also report the number of products returned for each category so /shop can
 * show the same totals without another round of category requests, and which
 * products are sativa, indica, hybrid, CBD… for the menu's store-wide filters
 * (lib/facets.ts), read from the same lists.
 */

import { facetsOf, type Facet, type FacetProduct } from "./facets";
import { eligibleSellers, MENU_API as BASE, type SellerProduct } from "./topSellers";

const PARAMS = "accountId=1204&locationId=1";
const TIMEOUT_MS = 20_000;

type Product = SellerProduct & FacetProduct & { coupons?: { id?: number | string }[] | null };
export type DealMap = {
  coupons: Record<string, number[]>;
  counts?: Record<string, number>;
  bestSellerCandidates?: number[];
  /** Strain type / cannabinoid -> the products that have it, Promos left out. */
  facets?: Partial<Record<Facet, number[]>>;
};

export function menuCategoryUrl(cat: number) {
  return `${BASE}?action=products&cat=${cat}&sortby=popular&page=1&limit=5000&${PARAMS}`;
}

export async function loadDealMap(revalidate: number, visit?: (product: Product, category: number) => void): Promise<DealMap> {
  const get = async (url: string) => {
    const res = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`Proteus ${res.status}`);
    return res.json();
  };

  // The categories the rows show, in the menu's own grouping.
  const rows = (await get(`${BASE}?action=products_by_category&${PARAMS}`)) as {
    success?: boolean;
    categories?: { id?: number | string; name?: string }[];
  };
  const categories = rows?.categories ?? [];
  const catIds = [...new Set(categories.map(c => Number(c?.id)).filter(id => Number.isSafeInteger(id) && id > 0))];
  // Keep the Promos row in the existing coupon map, never in the ranking.
  const pending = new Set(categories.filter(c => Number(c?.id) !== 45 && !/promos/i.test(c?.name ?? "")).map(c => Number(c?.id)));
  const candidates = new Set<number>();
  const facets = new Map<Facet, Set<number>>();

  const counts: Record<string, number> = {};
  const byCoupon = new Map<number, Set<number>>();
  // Drinks has a tile on /shop but is a child of Edibles, not a menu row.
  const includeDrinks = !catIds.includes(13);
  if (includeDrinks) catIds.push(13);
  for (const cat of catIds) {
    // One at a time on purpose — never a burst at Proteus. A category that fails
    // is skipped; the rest still count.
    let products: Product[] = [];
    try {
      const data = (await get(menuCategoryUrl(cat))) as {
        success?: boolean;
        pagination?: { totalCount?: number };
        products?: Product[];
      };
      if (data?.success && Array.isArray(data.products)) {
        const total = Number(data.pagination?.totalCount ?? data.products.length);
        if (Number.isSafeInteger(total) && total >= 0) counts[cat] = total;
        if (pending.has(cat)) {
          // Extra candidates let the live lookup replace recent sellouts.
          for (const row of eligibleSellers(data.products, 20)) candidates.add(Number(row.id));
          for (const row of eligibleSellers(data.products, Infinity)) {
            visit?.(row, cat);
            for (const facet of facetsOf(row)) {
              const ids = facets.get(facet);
              if (ids) ids.add(Number(row.id));
              else facets.set(facet, new Set([Number(row.id)]));
            }
          }
          pending.delete(cat);
        }
      }
      // Never expand coupon eligibility based on a subcategory request.
      if (cat === 13 && includeDrinks) continue;
      products = data?.products ?? [];
    } catch {
      continue;
    }
    for (const p of products) {
      const pid = Number(p?.id);
      if (!Number.isFinite(pid)) continue;
      for (const c of p?.coupons ?? []) {
        const cid = Number(c?.id);
        if (!Number.isFinite(cid)) continue;
        let set = byCoupon.get(cid);
        if (!set) byCoupon.set(cid, (set = new Set()));
        set.add(pid);
      }
    }
  }

  const coupons: Record<string, number[]> = {};
  for (const [cid, ids] of byCoupon) coupons[String(cid)] = [...ids];
  const result: DealMap = { coupons, counts };
  if (facets.size) result.facets = Object.fromEntries([...facets].map(([facet, ids]) => [facet, [...ids]]));
  if (rows.success && !pending.size && candidates.size) {
    // The pool is deliberately unordered by sales. Proteus ranks it globally
    // for the current shopper, after the browser requests the Top Sellers tab.
    result.bestSellerCandidates = [...candidates].sort((a, b) => a - b);
  }
  return result;
}
