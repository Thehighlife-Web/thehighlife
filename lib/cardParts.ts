/**
 * Splits a Proteus product name into the parts a product card shows
 * (components/ProductCards.tsx).
 *
 *   "Nick's Micro Garden | Flower | 3.5g | Lemon Cherry Gelato (Micro)"
 *     brand    Nick's Micro Garden
 *     title    Lemon Cherry Gelato (Micro)
 *     details  Flower, 3.5g
 *     strain   (from Proteus's own field when the name doesn't say)
 *
 * The parts of a name come in any order, so each one is recognised by what it
 * looks like: a size, a product type, a strain type, the brand. Anything not
 * recognised stays in the title, so no word of the name is ever dropped.
 *
 * Display only: the name in Proteus, the cart, search and orders is untouched.
 * Plain functions, no requests.
 */
export type CardParts = {
  brand: string;
  title: string;
  /** Product type first, then sizes: ["Flower", "3.5g"]. */
  details: string[];
  /** "Indica", "Sativa", "Hybrid"…; null when neither the name nor Proteus says. */
  strain: string | null;
};

/** For comparing names: letters and digits only, "&" / "and" / "n" alike. */
const key = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\s+(?:&|and|n)\s+/g, "n")
    .replace(/[^a-z0-9]/g, "");

const AMOUNT = String.raw`\d*\.?\d+\s?-?(?:mg|g|gr|gram|grams|oz|ml|pk|pks|pack|packs|ct|pc|pcs|count|piece|pieces)`;
const RATIO_TEXT = String.raw`\d+(?::\d+)+(?:\s*(?:thc|cbd|cbn|cbg|cbc|thcv)(?:\s*[:/&]?\s*(?:thc|cbd|cbn|cbg|cbc|thcv))*)?`;
/** "3.5g", "2pk .75g", "100mg Multi-dose 1pk", "2:1 THC:CBD", a bare "3.5". */
const SIZE = new RegExp(
  String.raw`^(?:(?:\(?${AMOUNT}\)?(?:\s*(?:multi-?dose|total|each))?|${RATIO_TEXT})[\s/x,]*)+$|^\d*\.\d+$`,
  "i",
);
const STRAIN = /^(?:indica|sativa|hybrid|hybrid \([is]\)|(?:indica|sativa)[ -](?:dominant|hybrid)|cbd)$/i;

const TYPE_WORDS = [
  "small batch", "micro", "exotic", "indoor", "flowers?", "ground flower", "smalls", "small buds", "mixed bud", "bud", "eighth",
  "pre-?\\s?rolls?", "packs?", "multi ?pack", "singles?", "blunts?", "cigars?", "joints?", "dub sack", "moon ?rocks?",
  "shake", "pre-?ground", "carts?", "cartridges?", "vapes?", "510", "thread", "aio", "all[- ]in[- ]one",
  "disposables?", "pods?", "battery", "edibles?", "gumm(?:y|ies)", "chews?", "chocolates?", "chocolate (?:bar|pieces)",
  "beverages?", "drinks?", "tinctures?", "capsules?", "tablets?", "mints?", "live", "rosin", "resin", "liquid",
  "diamonds?", "distillate", "kief", "bubble hash", "hash", "cured", "badder", "budder", "wax", "shatter",
  "concentrates?", "infused", "quad", "double", "mini", "minis", "solventless", "fast acting", "thca", "botanical",
  "full spectrum", "cones?", "rolling papers?", "papers?", "and", "&", "\\+", "-",
];
/** A part made only of type words (a size may sit among them: "Infused - 5pk Preroll"). */
const TYPE = new RegExp(String.raw`^(?:(?:${TYPE_WORDS.join("|")}|${AMOUNT})(?=$|[\s/-])[\s/-]*)+$`, "i");

const ACRONYM = /\b(?:aio|og|thc|thca|thcv|cbd|cbn|cbg|cbc|rso|xl|ocb|raw|thl|gmo|mac|nyc|usa|led|usb)\b/gi;

/** SHOUTED or all-lowercase text in Title Case; text with its own capitals is kept. */
function tidy(text: string): string {
  const s = text.replace(/\s+/g, " ").trim();
  if (/[a-z]/.test(s) && !/^[a-z]/.test(s)) return s;
  return s
    .toLowerCase()
    .replace(/(^|[\s(/&+-])([a-z])/g, (_, before: string, letter: string) => before + letter.toUpperCase())
    .replace(ACRONYM, (m) => m.toUpperCase());
}

const tidyType = (s: string) => tidy(s).replace(/\bpre-?\s?roll(s?)\b/gi, "Preroll$1");
/** "3.5 G" -> "3.5g"; ratios keep their capitals. */
const tidySize = (s: string) =>
  s.replace(new RegExp(AMOUNT, "gi"), (m) => m.replace(/\s+/g, "").toLowerCase()).replace(/\s+/g, " ").trim();

/** Is this part of the name the brand Proteus has on file (or its short form)? */
function isBrand(part: string, brand: string): boolean {
  const p = key(part);
  const b = key(brand);
  return p !== "" && b !== "" && (p === b || (p.length > 2 && (b.startsWith(p) || p.startsWith(b))));
}

export function cardParts(name: string, brandOnFile?: string | null, dominance?: string | null): CardParts {
  const parts = name
    .split("|")
    .map((s) => s.replace(/\*+/g, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  let brand = (brandOnFile ?? "").trim();

  if (brand) {
    // The brand leads the name, or comes second after a note like "Promo".
    const at = parts.slice(0, 2).findIndex((p) => isBrand(p, brand));
    if (at !== -1) {
      const part = parts[at];
      const same = key(part) === key(brand) || key(brand).startsWith(key(part));
      // "RAW CLASSIC" for the brand RAW: "CLASSIC" still belongs to the name.
      const extra = same ? "" : part.slice(brand.length).replace(/^[\s:,-]+/, "");
      if (!same && !part.toLowerCase().startsWith(brand.toLowerCase())) {
        /* the same letters written differently: leave the part in the name */
      } else if (extra) parts.splice(at, 1, extra);
      else if (parts.length > 1) parts.splice(at, 1);
    }
  } else if (parts.length > 1 && !TYPE.test(parts[0]) && !SIZE.test(parts[0])) {
    brand = parts.shift() as string;
  }

  const kinds: string[] = [];
  const sizes: string[] = [];
  const title: string[] = [];
  let strain: string | null = null;
  for (const part of parts) {
    if (SIZE.test(part)) sizes.push(tidySize(part));
    else if (STRAIN.test(part) && !strain) strain = tidy(part);
    else if (TYPE.test(part)) kinds.push(tidyType(part));
    else title.push(tidy(part));
  }
  // Nothing but types and sizes ("BIC | Lighter" has a title; "RAW | Cones" doesn't).
  if (title.length === 0) title.push(kinds.shift() ?? sizes.shift() ?? tidy(name));

  return {
    brand,
    title: title.join(" · "),
    details: [...new Set([...kinds, ...sizes])],
    strain: strain ?? (dominance?.trim() ? tidy(dominance) : null),
  };
}

/** A lab tag as the card shows it: "THC: 24.7657%" -> ["THC", "24.8%"].
 *  null for a trace that rounds to 0, and for a percentage on a product sold in mg:
 *  on edibles Proteus writes the milligrams with a % sign ("THC: 96.35%" on a
 *  100mg pack). */
export function labFigure(tag: string, name: string): [string, string] | null {
  const m = /^\s*([^:]+):\s*(\d+(?:\.\d+)?)\s*(%|mg)?\s*$/i.exec(tag);
  if (!m) return null;
  const unit = (m[3] ?? "%").toLowerCase();
  if (unit === "%" && /\d\s?mg\b/i.test(name)) return null;
  const value = Number(Number(m[2]).toFixed(1));
  return value > 0 ? [m[1].trim(), `${value}${unit}`] : null;
}
