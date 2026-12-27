/**
 * Builds the product → deal map served by app/api/deal-map/route.ts (read the
 * notes there first: why it exists, and the Proteus rate-limit rules it keeps).
 *
 * Also report the number of products returned for each category so /shop can
 * show the same totals without another round of category requests.
 */

const BASE = "https://cart.proteus420.com/highlife/api_cart_v2.cfm";
const PARAMS = "accountId=1204&locationId=1";
const TIMEOUT_MS = 20_000;

type Product = { id?: number | string; coupons?: { id?: number | string }[] | null };
export type DealMap = {
  coupons: Record<string, number[]>;
  counts?: Record<string, number>;
};

export function menuCategoryUrl(cat: number) {
  return `${BASE}?action=products&cat=${cat}&page=1&limit=5000&${PARAMS}`;
}

export async function loadDealMap(revalidate: number): Promise<DealMap> {
  const get = async (url: string) => {
    const res = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`Proteus ${res.status}`);
    return res.json();
  };

  // The categories the rows show, in the menu's own grouping.
  const rows = (await get(`${BASE}?action=products_by_category&${PARAMS}`)) as {
    categories?: { id?: number | string }[];
  };
  const catIds = [
    ...new Set(
      (rows?.categories ?? []).map((c) => Number(c?.id)).filter((id) => Number.isFinite(id) && id > 0),
    ),
  ];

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
  return { coupons, counts };
}
