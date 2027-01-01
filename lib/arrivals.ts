/** Only public menu data should be sent to the carousel. */
export type Arrival = {
  id: number;
  brand: string;
  title: string;
  details: string;
  photo: string;
  category: number;
};

const ny = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
});
const DAY_MS = 86_400_000;
const months = "january february march april may june july august september october november december".split(" ");

// Export headings can differ in case, spacing and underscores.
// Only consider product creation fields. Package receipts and edits aren't arrivals.
export function creationField(key: string) {
  return /^(?:product)?(?:created(?:on|at|date|datetime|timestamp)?|datecreated|createdtime|creationdate|createdatetime|dateadded|addeddate|addedon)$/
    .test(key.replace(/[_ -]/g, "").toLowerCase());
}

function calendarString(text: string): string {
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(.*)$/.exec(text);
  const cf = /^([a-z]{3,9}),?\s+(\d{1,2}),?\s+(\d{4})(.*)$/i.exec(text);
  const parts = us || cf;
  if (!parts) return text;
  const month = cf ? months.findIndex(m => m === cf[1].toLowerCase() || m.slice(0, 3) === cf[1].toLowerCase()) + 1 : Number(parts[1]);
  return parts[3] + "-" + String(month).padStart(2, "0") + "-" + parts[2].padStart(2, "0") + parts[4];
}

/** Use New York calendar days even across changes to daylight saving time. */
export function arrivalDay(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const text = calendarString(value.trim()).replace(/ ([-+]\d\d):?(\d\d)$/, "$1:$2");
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d\d):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?(Z|[+-]\d\d:\d\d)?)?$/.exec(text);
  if (!iso || Number(iso[4] || 0) > 23) return null;
  const key = text.slice(0, 10);
  const ms = Date.parse(key);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== key) return null;
  if (!iso[6]) return ms / DAY_MS; // Proteus SQL timestamps without an offset are store-local.
  const time = Date.parse(text.replace(" ", "T"));
  return Number.isFinite(time) ? Date.parse(ny.format(time)) / DAY_MS : null;
}

export function inArrivalWindow(day: number, now: Date): boolean {
  const today = Date.parse(ny.format(now)) / DAY_MS;
  return day <= today && day > today - 50;
}

// Private, two-column Proteus export. Deliberately reject full POS exports,
// ambiguous headers, invalid rows and IDs with conflicting dates.
export function currentCreationDays(csv: string | undefined, now: Date): Map<number, number> {
  const days = new Map<number, number>();
  if (!csv?.trim()) return days;
  // Hosting dashboards can store multi-line values with escaped newlines.
  const [header, ...rows] = csv.trim().replace(/\\r\\n|\\n/g, "\n").split(/\r\n?|\n/);
  const pair = /^ *(?:"([^"]*)"|([^",\t]*)) *[,\t] *(?:"([^"]*)"|([^",\t]*)) *$/;
  function fields(line: string) {
    if (line.length > 150) return [];
    const m = pair.exec(line);
    return m ? [(m[1] ?? m[2]).trim(), (m[3] ?? m[4]).trim()] : [];
  }
  const names = fields(header);
  const idCol = names.findIndex(k => /^(?:product[ _-]?)?id$/i.test(k));
  const dateCol = names.findIndex(creationField);
  if (idCol < 0 || dateCol < 0) return days;
  const conflicts = new Set<number>();
  for (const row of rows) {
    const values = fields(row);
    if (!/^\d+$/.test(values[idCol])) continue;
    const id = Number(values[idCol]);
    if (!Number.isSafeInteger(id) || id < 1 || conflicts.has(id)) continue;
    const day = arrivalDay(values[dateCol]);
    if (day === null || !inArrivalWindow(day, now) || (days.has(id) && days.get(id) !== day)) {
      days.delete(id);
      conflicts.add(id);
    } else {
      days.set(id, day);
    }
  }
  return days;
}

type Listing = {
  id?: number | string;
  name?: string;
  websiteName?: string;
  brand?: string;
  imageUrl?: string;
  categoryId?: number | string;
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
const clean = (value?: string) => value?.replace(/\s+/g, " ").trim() || "";

export function asArrival(p: Listing, category = Number(p.categoryId)): Arrival | null {
  const id = Number(p.id);
  const photo = photoUrl(p.imageUrl);
  const label = clean(p.websiteName) || clean(p.name);
  if (!Number.isSafeInteger(id) || id < 1 || !photo || !label || category === 45) return null;
  const parts = label.split("|").map(x => x.trim()).filter(Boolean);
  const brand = parts.length > 1 ? parts.shift()! : clean(p.brand);
  // The store uses both "Brand | Name | Size | Format" and "Brand | Format | Size | Name".
  const titleIndex = parts.findIndex(part => !generic.test(part) && !/^(?:indica|sativa|hybrid)$/i.test(part));
  const title = parts.splice(Math.max(0, titleIndex), 1)[0] || label;
  return {
    id, brand, title, details: parts.join(" · "), photo,
    category: Number.isSafeInteger(category) && category > 0 ? category : 0,
  };
}

/** Start with one product from each brand, then continue through the rest. */
export function rotateArrivals(rows: Arrival[]): Arrival[] {
  const seen = new Set<number>();
  const buckets = new Map<string, Arrival[]>();
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const key = row.brand.toLowerCase();
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(row);
  }
  const out: Arrival[] = [];
  for (let i = 0; out.length < seen.size; i++) {
    for (const bucket of buckets.values()) if (bucket[i]) out.push(bucket[i]);
  }
  return out;
}
