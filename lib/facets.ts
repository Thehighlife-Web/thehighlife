/**
 * Strain type and cannabinoid filters for the menu: which ones a product
 * belongs to, and how a choice is written, matched and counted. The screen side
 * is app/components/MenuFacets.tsx; lib/deal-map.ts sorts the whole catalog with
 * the same rules for the store-wide lists.
 *
 * Proteus has no such filters. (JSCart's "Strains" dropdown is a list of ~470
 * strain NAMES, hidden on this site.) So each product is read from the fields
 * the menu already gets:
 *
 *   strain        the name when it says so ("… | Sativa"), else Proteus's own
 *                 field. The name wins because that is what the card prints;
 *                 the two disagree on about one product in twelve.
 *   CBN CBG CBC   the name ("2:1 THC:CBN"). The list carries no lab figure for
 *   THCV          them.
 *   CBD           the name, or a lab figure that is more than a trace. Nearly
 *                 every flower and vape tests at 0.05–2% CBD, and none of those
 *                 is a CBD product: measured on the full menu, the traces stop
 *                 at 2% of the THC figure and the real ones start at 10%.
 *   THC           a lab figure, the name, or a strain type.
 *   terpenes      the three strongest on the lab report. Not in the product
 *                 list: they come by product id from /api/terps (terpeneOf).
 *
 * ⚠️ Never read the product DESCRIPTION for this. Many are generated copy that
 * claims CBD in products whose lab result says 0.
 *
 * Plain functions with no imports (tests/facets.test.mjs runs this file as is).
 */

export const STRAINS = [
  { id: "sativa", label: "Sativa" },
  { id: "indica", label: "Indica" },
  { id: "hybrid", label: "Hybrid" },
] as const;

export const CANNABINOIDS = [
  { id: "thc", label: "THC" },
  { id: "cbd", label: "CBD" },
  { id: "cbn", label: "CBN" },
  { id: "cbg", label: "CBG" },
  { id: "cbc", label: "CBC" },
  { id: "thcv", label: "THCV" },
] as const;

/** The eight cannabis is usually described by, each with what it smells of (as
 *  on the product page). Smell only, never an effect: that would be a health claim. */
export const TERPENES = [
  { id: "limonene", label: "Limonene", scent: "Citrus" },
  { id: "caryophyllene", label: "Caryophyllene", scent: "Pepper, spice" },
  { id: "myrcene", label: "Myrcene", scent: "Earthy, musky" },
  { id: "humulene", label: "Humulene", scent: "Hoppy, woody" },
  { id: "linalool", label: "Linalool", scent: "Floral, lavender" },
  { id: "pinene", label: "Pinene", scent: "Pine" },
  { id: "terpinolene", label: "Terpinolene", scent: "Herbal, piney" },
  { id: "ocimene", label: "Ocimene", scent: "Sweet, herbal" },
] as const;

export type Terp = (typeof TERPENES)[number]["id"];
export type Facet = (typeof STRAINS)[number]["id"] | (typeof CANNABINOIDS)[number]["id"] | Terp;

export type FacetProduct = {
  id?: number | string;
  name?: string;
  dominance?: string | null;
  shortDescription?: string | null;
  thc?: number | string | null;
  cbd?: number | string | null;
};

const ALL = [...STRAINS, ...CANNABINOIDS, ...TERPENES];
const ORDER: Facet[] = ALL.map((f) => f.id);
const LABELS = new Map<string, string>(ALL.map((f) => [f.id, f.label]));
const STRAIN_IDS = new Set<string>(STRAINS.map((f) => f.id));
const TERP_IDS = new Set<string>(TERPENES.map((f) => f.id));

export const isStrain = (f: Facet) => STRAIN_IDS.has(f);
export const isTerp = (f: Facet): f is Terp => TERP_IDS.has(f);
export const labelOf = (f: Facet) => LABELS.get(f) ?? f;

const figure = (v: unknown) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
};

function strainWords(text: unknown): Facet[] {
  const s = String(text ?? "").toLowerCase();
  // "Hyprid" is how Proteus's short description spells it on a few products.
  return (["sativa", "indica", "hybrid"] as const).filter((w) =>
    (w === "hybrid" ? /\bhy[bp]rid\b/ : new RegExp(`\\b${w}\\b`)).test(s),
  );
}

/** A lab report's name for one of the terpenes above: "Beta-caryophyllene", "alpha-Pinene". */
export function terpeneOf(name: string): Terp | null {
  if (/oxide/i.test(name)) return null; // caryophyllene oxide is another compound
  // Whole words: "terpinene" is not a pinene.
  return TERPENES.find((t) => new RegExp(`\\b${t.id}\\b`, "i").test(name))?.id ?? null;
}

/** Everything a product counts as, terpenes aside. "Sativa-Hybrid" is both: it shows under either. */
export function facetsOf(p: FacetProduct): Facet[] {
  const named = [p.name, p.dominance, p.shortDescription].map(strainWords);
  const strain = named.find((words) => words.length > 0) ?? [];

  // "CBD" can also be what Proteus has in the strain field.
  const name = `${p.name ?? ""} ${p.dominance ?? ""}`;
  const says = (word: string) => new RegExp(`\\b${word}\\b`, "i").test(name);
  const thc = figure(p.thc);
  const cbd = figure(p.cbd);

  const has: Facet[] = [...strain];
  if (thc > 0 || says("THC") || strain.length > 0) has.push("thc");
  if (says("CBD") || (cbd >= 1 && cbd >= thc * 0.05)) has.push("cbd");
  if (says("CBN")) has.push("cbn");
  if (says("CBG")) has.push("cbg");
  if (says("CBC")) has.push("cbc");
  if (says("THC-?V")) has.push("thcv");
  return has;
}

/** The choice as one word for the page address: ["cbn","sativa"] -> "sativa.cbn". */
export function facetValue(picked: readonly Facet[]): string {
  return ORDER.filter((f) => picked.includes(f)).join(".");
}

/** Back from the address. null when it isn't ours (JSCart's own strain ids are numbers). */
export function parseFacets(value: unknown): Facet[] | null {
  const parts = String(value ?? "").split(".").filter(Boolean);
  if (parts.length === 0 || !parts.every((p) => LABELS.has(p))) return null;
  return ORDER.filter((f) => parts.includes(f));
}

/** ["sativa","hybrid","cbn"] -> "Sativa & Hybrid, CBN" */
export function facetLabel(picked: readonly Facet[]): string {
  const strains = picked.filter(isStrain).map(labelOf).join(" & ");
  const contents = picked.filter((f) => !isStrain(f)).map(labelOf).join(" + ");
  return [strains, contents].filter(Boolean).join(", ");
}

/**
 * Strain types widen (Sativa + Hybrid = either one); cannabinoids and terpenes
 * narrow (THC + CBN = made with both), because one product carries several and
 * nearly all of them carry THC.
 */
export function matches(has: readonly Facet[], picked: readonly Facet[]): boolean {
  const strains = picked.filter(isStrain);
  return (
    (strains.length === 0 || strains.some((f) => has.includes(f))) &&
    picked.every((f) => isStrain(f) || has.includes(f))
  );
}

/** The choice after tapping one option. */
export function toggle(picked: readonly Facet[], f: Facet): Facet[] {
  const next = picked.includes(f) ? picked.filter((x) => x !== f) : [...picked, f];
  return ORDER.filter((x) => next.includes(x));
}

/** How many products each option would show next to what is already chosen. */
export function countFacets(products: readonly (readonly Facet[])[], picked: readonly Facet[]): Record<Facet, number> {
  const others = picked.filter((f) => !isStrain(f));
  return Object.fromEntries(
    ORDER.map((f) => {
      const choice = isStrain(f) ? [f, ...others] : [...picked, f];
      return [f, products.filter((has) => matches(has, choice)).length];
    }),
  ) as Record<Facet, number>;
}

/** Splits ids so each comma-joined piece fits in `room` characters. Proteus's
 *  server answers 404 to an address with more than 2,048 after the "?". */
export function splitIds(ids: readonly number[], room: number): string[] {
  const parts: string[] = [];
  for (const id of ids) {
    const last = parts.length - 1;
    if (last >= 0 && parts[last].length + 1 + String(id).length <= room) parts[last] += `,${id}`;
    else parts.push(String(id));
  }
  return parts;
}

type Row = { id?: number | string; thc?: unknown; cbd?: unknown; weight?: unknown; onSale?: unknown };
const SORT_KEYS: Record<string, (p: Row) => number> = {
  newest: (p) => -figure(p.id),
  sale: (p) => (p.onSale ? 0 : 1),
  THC_hightolow: (p) => -figure(p.thc),
  THC_lowtohigh: (p) => figure(p.thc),
  CBD_hightolow: (p) => -figure(p.cbd),
  CBD_lowtohigh: (p) => figure(p.cbd),
  weight_hightolow: (p) => -figure(p.weight),
  weight_lowtohigh: (p) => figure(p.weight),
};

/** Joins the answers for several pieces of one list, each already in order.
 *  (Name and price are sorted by lib/sortProducts.ts, as on every list.) Best
 *  Sellers sends no figure to sort by, so there the pieces take turns. */
export function joinSorted<T extends Row>(lists: readonly T[][], sortby: string): T[] {
  const turns: T[] = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) if (i < list.length) turns.push(list[i]);
  }
  const key = SORT_KEYS[sortby];
  return key ? turns.sort((a, b) => key(a) - key(b)) : turns;
}
