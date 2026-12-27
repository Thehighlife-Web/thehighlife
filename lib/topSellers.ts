/** Public West Babylon catalog only. Proteus assigns the sales order. */
export const MENU_API = "https://cart.proteus420.com/highlife/api_cart_v2.cfm";
export const TOP_SELLER_LIMIT = 10;

export type SellerProduct = {
  id?: number | string;
  name?: string;
  websiteName?: string;
  price?: number | string;
  inventory?: number | string;
  inStock?: boolean | number | string;
  subsOnly?: boolean | number;
  medicalOnly?: boolean | number;
  medicalsalesonly?: boolean | number;
};

const INTERNAL = /^\s*(?:(?:debit|service|card|atm|credit|processing)\s*fee\s*$|(?:promo|sample)\s*\||test\b|dnu\b|do not use\b)|\bocm\s+test\b/i;

function eligible(p: SellerProduct) {
  if (p.subsOnly || p.medicalOnly || p.medicalsalesonly) return false;
  if (!(p.websiteName || p.name)?.trim() || INTERNAL.test(p.name ?? "") || INTERNAL.test(p.websiteName ?? "")) return false;
  return Number(p.inStock) > 0 && Number(p.inventory) > 0 && Number(p.price) >= 0.5;
}

/** Keep the native order and the entire product object, including member prices. */
export function eligibleSellers<T extends SellerProduct>(rows: T[], limit: number, candidates?: Set<number>): T[] {
  const seen = new Set<number>();
  const results: T[] = [];
  for (const row of rows) {
    const id = Number(row?.id);
    if (!Number.isSafeInteger(id) || id <= 0 || seen.has(id) || (candidates && !candidates.has(id))) continue;
    if (!eligible(row)) continue;
    seen.add(id);
    results.push(row);
    if (results.length === limit) break;
  }
  return results;
}

const PARAMS = new Set(["action", "cat", "sortby", "page", "limit", "accountId", "locationId"]);

/** Reject any additional filters, including future ones, and all other stores. */
export function topSellersRequest(path: string, input: RequestInfo | URL, init?: RequestInit): Request | null {
  if (path !== "/" && path !== "/menu" && path !== "/menu/") return null;
  const raw = input instanceof Request ? input.url : String(input);
  if (!raw.startsWith(MENU_API + "?")) return null;
  if ((init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase() !== "GET") return null;
  const q = new URL(raw).searchParams;
  if (q.get("action") !== "products" || q.get("cat") !== "0" || q.get("sortby") !== "popular" || q.get("page") !== "1") return null;
  if ((q.has("accountId") && q.get("accountId") !== "1204") || (q.has("locationId") && q.get("locationId") !== "1")) return null;
  for (const key of q.keys()) if (!PARAMS.has(key) || q.getAll(key).length !== 1) return null;
  return new Request(input, init);
}

/** JSCart normally uses this ids lookup for favorites. It can include sold-out
 * products, so check availability again before choosing the first ten. */
export async function loadTopSellers(request: Request, send: typeof fetch) {
  // The local map holds public IDs only. Never forward JSCart headers to it.
  const map = await send("/api/deal-map", { signal: AbortSignal.timeout(4000) });
  if (!map.ok) return null;
  const ids: unknown = (await map.json())?.bestSellerCandidates;
  if (!Array.isArray(ids) || !ids.length || !ids.every(id => Number.isSafeInteger(id) && id > 0)) return null;
  const candidates = new Set<number>(ids);

  const url = new URL(request.url);
  url.searchParams.delete("cat");
  url.searchParams.delete("page");
  url.searchParams.delete("limit");
  url.searchParams.set("ids", [...candidates].join(","));
  // Preserve the original request's location and authentication for Proteus.
  const response = await send(new Request(url, request), { redirect: "error" });
  if (!response.ok) return null;
  const data = await response.json();
  if (!data?.success || !Array.isArray(data.products)) return null;
  const products = eligibleSellers(data.products, TOP_SELLER_LIMIT, candidates);
  const pagination = { ...data.pagination, page: 1, totalCount: products.length, totalPages: 1, hasMore: false };
  return { response, data: { ...data, products, pagination } };
}
