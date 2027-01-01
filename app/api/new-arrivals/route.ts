import { asArrival, rotateArrivals, type Arrival } from "@/lib/arrivals";
import { eligibleSellers, MENU_API, type SellerProduct } from "@/lib/topSellers";

// Match West Babylon’s What’s New tab. Cache this public request across visitors.
export const revalidate = 900;
const url = MENU_API + "?action=products&whatsnew=1&sortby=newest&page=1&limit=5000&accountId=1204&locationId=1";

async function arrivals(): Promise<Arrival[]> {
  const response = await fetch(url, {
    next: { revalidate },
    credentials: "omit",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) return [];
  const feed = await response.json();
  if (feed?.success !== true || feed.authenticated !== false || !Array.isArray(feed.products)) return [];
  const rows = eligibleSellers<SellerProduct>(feed.products, Infinity);
  return rotateArrivals(rows.map(asArrival).filter((item): item is Arrival => item !== null));
}

export async function GET() {
  const items = await arrivals().catch(() => []);
  return Response.json({ items }, { headers: { "X-Robots-Tag": "noindex" } });
}
