import { asArrival, inArrivalWindow, rotateArrivals, type Arrival } from "@/lib/arrivals";
import { loadDealMap } from "@/lib/deal-map";
import { productCreationDays } from "@/lib/proteus";

// Same interval and public GET cache keys as /api/deal-map. This route is
// separate so a slow or unavailable creation feed can never delay the menu.
export const revalidate = 900;

async function arrivals(dates: Map<number, number>) {
  if (!dates.size) return [];
  const now = new Date();
  const items: Arrival[] = [];
  // Only items in the public West Babylon menu, in stock and with a real photo.
  await loadDealMap(revalidate, (row, category) => {
    const day = dates.get(Number(row.id));
    if (day === undefined || !inArrivalWindow(day, now)) return;
    const item = asArrival(row, category);
    if (item) items.push(item);
  });
  items.sort((a, b) => dates.get(b.id)! - dates.get(a.id)! || b.id - a.id);
  return rotateArrivals(items);
}

export async function GET() {
  const { dates, state } = await productCreationDays(revalidate);
  const items = await arrivals(dates).catch(() => []);
  const preview = process.env.HL_DEPLOY_PREVIEW === "true" ? state : undefined;
  return Response.json({ items, preview }, { headers: { "X-Robots-Tag": "noindex" } });
}
