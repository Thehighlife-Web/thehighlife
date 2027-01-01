/** Only public menu data should be sent to the carousel. */
export type Arrival = {
  id: number;
  brand: string;
  title: string;
  details: string;
  photo: string;
  brandId: number;
  price: number;
  was?: number;
};

type Listing = {
  id?: number | string;
  name?: string;
  websiteName?: string;
  brand?: string;
  imageUrl?: string;
  categoryId?: number | string;
  brandId?: number | string;
  price?: number | string;
  salePrice?: number | string;
  hasCustomerPrice?: boolean;
};

/** Keep the actual packaging, never a missing-image tile, relative link or foreign URL. */
function photoUrl(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash) return null;
    if (url.hostname === "d3ilo4wq1uvg39.cloudfront.net" && /^\/[\w+=\/-]+$/.test(url.pathname)) return url.href;
    if (url.hostname === "proteusimages.s3.us-west-1.amazonaws.com" && url.pathname.startsWith("/highlife/products/")) return url.href;
  } catch { /* skip missing or malformed photos */ }
  return null;
}

const generic = /^(?:[.\d]+\s*(?:g|oz|mg|pk|ct|ml)\b|(?:indoor |ground )?flower$|(?:infused |uninfused )?pre[- ]?rolls?(?: pack)?$|aio$|(?:live )?(?:resin|rosin)$|(?:hash holes?|vapes?|edibles?|gumm(?:y|ies)|cartridges?|510 cart)$)/i;
const clean = (value?: string) => typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";

export function asArrival(p: Listing): Arrival | null {
  const brandId = Number(p.brandId);
  const brandName = clean(p.brand);
  if (!Number.isSafeInteger(brandId) || brandId < 1 || !brandName) return null;
  const regular = Number(p.price);
  const sale = Number(p.salePrice);
  // Use only public single-item prices. Never stack coupons, assume a multi-buy
  // quantity or publish customer pricing in the shared response.
  if (p.hasCustomerPrice || !Number.isFinite(regular) || regular < 0.5) return null;
  if (p.salePrice && (!Number.isFinite(sale) || sale < 0 || (sale > 0 && sale < 0.5) || sale > regular)) return null;
  const discounted = sale > 0 && sale < regular;
  const id = Number(p.id);
  const photo = photoUrl(p.imageUrl);
  const label = clean(p.websiteName) || clean(p.name);
  if (!Number.isSafeInteger(id) || id < 1 || !photo || !label || Number(p.categoryId) === 45) return null;
  const parts = label.split("|").map(x => x.trim()).filter(Boolean);
  const prefix = parts.length > 1 ? parts.shift()! : "";
  const brand = brandName === "TheHighLife" ? "The High Life" : brandName;
  const series = prefix.toLowerCase().startsWith(brand.toLowerCase()) ? prefix.slice(brand.length).trim() : prefix;
  // The store uses both "Brand | Name | Size | Format" and "Brand | Format | Size | Name".
  const titleIndex = parts.findIndex(part => !generic.test(part) && !/^(?:indica|sativa|hybrid)$/i.test(part));
  const title = parts.splice(Math.max(0, titleIndex), 1)[0] || label;
  return {
    id, brandId, brand, title, details: [series, ...parts].filter(Boolean).join(" · "), photo,
    price: discounted ? sale : regular,
    ...(discounted ? { was: regular } : {}),
  };
}

/** Start with one product from each brand, then continue through the rest. */
export function rotateArrivals(rows: Arrival[]): Arrival[] {
  const seen = new Set<number>();
  const buckets = new Map<number, Arrival[]>();
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const key = row.brandId;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(row);
  }
  const out: Arrival[] = [];
  for (let i = 0; out.length < seen.size; i++) {
    for (const bucket of buckets.values()) if (bucket[i]) out.push(bucket[i]);
  }
  return out;
}
