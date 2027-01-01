import { asArrival, currentCreationDays, rotateArrivals, type Arrival } from "@/lib/arrivals";
import { loadDealMap } from "@/lib/deal-map";

// Share the menu's public GET cache. The West Babylon product feeds expose
// no entry dates. Never substitute restock, sale dates or descending IDs.
export const revalidate = 900;

async function arrivals() {
  const dates = currentCreationDays(process.env.PROTEUS_ARRIVALS_CSV, new Date());
  if (!dates.size) return [];
  const items: Arrival[] = [];
  // Only items in the public West Babylon menu, in stock and with a real photo.
  await loadDealMap(revalidate, (row, category) => {
    if (!dates.has(Number(row.id))) return;
    const item = asArrival(row, category);
    if (item) items.push(item);
  });
  items.sort((a, b) => dates.get(b.id)! - dates.get(a.id)! || b.id - a.id);
  return rotateArrivals(items);
}

export async function GET() {
  const items = await arrivals().catch(() => []);
  return Response.json({ items }, { headers: { "X-Robots-Tag": "noindex" } });
}
