/**
 * Which products are in the store-wide percent deal ("10% off the whole store").
 *
 * WHY THIS EXISTS: Proteus attaches ONE coupon to each product in its products
 * response. A product that is in a B1G1 deal AND in the store-wide 10% shows only
 * the B1G1, so the browser can't tell that one of them on its own rings up 10% off.
 * Only the 10% deal's own product list says so, and that list is ~640KB, far too
 * big for every shopper to download. So this route fetches it on a schedule and
 * hands the browser just the ids (a few KB). ProteusCouponPrice reads it.
 *
 * ⚠️ PROTEUS RATE LIMIT. Proteus bans an IP for an hour (longer if repeated) when
 * it sees sustained traffic above normal storefront use. Their ask: pull data on
 * a sensible schedule and cache it. That is this route:
 *  - `revalidate = 900` makes the response static and rebuilt in the background
 *    at most once every 15 minutes, no matter how many shoppers ask for it.
 *  - Both fetches carry `next: { revalidate: 900 }` (Next's data cache), so a
 *    rebuild that needs the same data inside the window doesn't refetch it.
 *  - Do NOT add `dynamic = "force-dynamic"` here: in this Next version that turns
 *    every fetch into `no-store`, i.e. two Proteus requests per page view.
 *  These calls come from the web host, never from the store's own IP (which the
 *  kiosks use).
 *
 * WHICH DEAL: the percent deal whose name says "whole store", "storewide",
 * "store wide" or "entire store". Name the deal that way in Proteus and this finds
 * it; with none, the list is empty and cards simply show what they did before.
 *
 * Always answers 200. On any failure: { dealId: null, percent: 0, ids: [] }.
 */

export const revalidate = 900;

const BASE = "https://cart.proteus420.com/highlife/api_cart_v2.cfm";
const PARAMS = "accountId=1204&locationId=1";
const DEALS_URL = `${BASE}?action=deals&${PARAMS}`;
const STOREWIDE = /\b(whole\s+store|store\s*-?\s*wide|entire\s+store)\b/i;

type Deal = { id?: number | string; type?: string; amount?: number | string; name?: string; message?: string };
type Body = { dealId: number | null; percent: number; ids: number[] };

const EMPTY: Body = { dealId: null, percent: 0, ids: [] };

async function load(): Promise<Body> {
  const dealsRes = await fetch(DEALS_URL, { next: { revalidate } });
  if (!dealsRes.ok) return EMPTY;
  const dealsData = (await dealsRes.json()) as { deals?: Deal[] } | Deal[];
  const deals = Array.isArray(dealsData) ? dealsData : (dealsData?.deals ?? []);

  const deal = deals.find((d) => {
    const amount = Number(d?.amount);
    return (
      d?.type === "percent" &&
      amount > 0 &&
      amount < 100 &&
      STOREWIDE.test(`${d?.name ?? ""} ${d?.message ?? ""}`)
    );
  });
  const dealId = Number(deal?.id);
  if (!deal || !Number.isFinite(dealId)) return EMPTY;

  // Proteus returns the whole list in one response (the limit is generous on
  // purpose so a bigger store-wide list isn't cut off).
  const productsRes = await fetch(
    `${BASE}?action=products&coupon=${dealId}&page=1&limit=5000&${PARAMS}`,
    { next: { revalidate } },
  );
  if (!productsRes.ok) return EMPTY;
  const productsData = (await productsRes.json()) as { products?: { id?: number | string }[] };
  const ids = (productsData?.products ?? [])
    .map((p) => Number(p?.id))
    .filter((id) => Number.isFinite(id));

  return { dealId, percent: Number(deal.amount), ids };
}

export async function GET() {
  let body: Body = EMPTY;
  try {
    body = await load();
  } catch {
    /* Proteus unreachable: cards fall back to what they showed before */
  }
  return Response.json(body, { headers: { "X-Robots-Tag": "noindex" } });
}
