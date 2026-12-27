import { loadDealMap, type DealMap } from "@/lib/deal-map";

/**
 * Which deal each product is in — for the /menu category rows.
 *
 * WHY THIS EXISTS: the menu's front page ("All Products": a row per category) is
 * loaded with `action=products_by_category`, and Proteus sends every product in
 * that response with an EMPTY `coupons` list. So the rows had no idea that the
 * 1937 eighth is in "10% off the whole store" or that SP Farms is "2 FOR $50",
 * and ProteusCouponPrice could print nothing on them. The full per-category lists
 * (`action=products&cat=N`, what "View All" loads) DO carry each product's
 * coupon — but they're hundreds of KB each, far too much for every shopper. So
 * this route reads them on a schedule (lib/deal-map.ts) and hands the browser
 * only public identifiers and per-category item counts.
 *
 * There is no single "whole catalog" call: `cat=0` and no-cat both return just
 * the featured picks. Hence one request per category.
 *
 * These same requests now use Proteus's Best Sellers order. If every public
 * category succeeds, include up to 20 eligible IDs per category, excluding
 * Promos. JSCart requests that pool by ID when showing Top Sellers so Proteus
 * can rank across categories with current stock and customer-specific prices.
 * No prices or shopper information are stored in this response.
 *
 * ⚠️ PROTEUS RATE LIMIT — same rules as app/api/storewide-deal/route.ts:
 *  - `revalidate = 900` makes the response static and rebuilt in the background
 *    at most once every 15 minutes, however many shoppers ask for it.
 *  - Every fetch carries `next: { revalidate: 900 }` (Next's data cache).
 *  - Do NOT add `dynamic = "force-dynamic"`: in this Next version that turns every
 *    fetch into `no-store`, i.e. a dozen Proteus requests per page view.
 *  - The category lists are fetched ONE AT A TIME, never in a burst.
 *  So: at most ~12 GETs per 15 minutes (plus once per build), from the web host,
 *  never from the store's own IP (which the kiosks use). The storefront swaps
 *  the Top Sellers grid request for its native ID lookup.
 *
 * Each fetch gives up after 20s, so a slow Proteus can't hang a build (this route
 * is prerendered at build time). Always answers 200; on any failure the map is
 * empty and the menu cards simply show what they did before.
 */

export const revalidate = 900;

export async function GET() {
  let body: DealMap = { coupons: {} };
  try {
    body = await loadDealMap(revalidate);
  } catch {
    /* Proteus unreachable: the cards fall back to what they showed before */
  }
  return Response.json(body, { headers: { "X-Robots-Tag": "noindex" } });
}
