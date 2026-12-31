import type { Terp } from "@/lib/facets";
import { getTerpeneIds, isConfigured } from "@/lib/proteus";

/**
 * GET /api/terps → { terps: { limonene: [4426, …], myrcene: […] } }
 *
 * Which products have each terpene among their three strongest, for the menu's
 * terpene filter (app/components/MenuFacets.tsx).
 *
 * The shop's own product lists carry no terpenes. Proteus's back-office feed has
 * them for the whole catalog in ONE request, but it needs the store's key and
 * also returns wholesale costs, so it is read here and only ids are passed on.
 *
 * ⚠️ PROTEUS RATE LIMIT — the same rules as app/api/deal-map/route.ts: static,
 * rebuilt in the background at most once every 15 minutes however many shoppers
 * ask, so at most 1 request per 15 minutes (plus once per build). Do NOT add
 * `dynamic = "force-dynamic"`.
 *
 * A failed rebuild throws, so Next keeps serving the last good answer. Only the
 * build itself settles for an empty one: the menu then shows no terpene filter
 * until the first rebuild.
 */

export const revalidate = 900;

export async function GET() {
  let terps: Partial<Record<Terp, number[]>> = {};
  try {
    if (isConfigured()) terps = await getTerpeneIds(revalidate);
  } catch (e) {
    if (process.env.NEXT_PHASE !== "phase-production-build") throw e;
  }
  return Response.json({ terps }, { headers: { "X-Robots-Tag": "noindex" } });
}
