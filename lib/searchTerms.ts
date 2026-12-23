/**
 * Turns what a shopper types into words Proteus's product search can match.
 * Used by app/components/ProteusSearchFix.tsx. Plain functions, no network.
 *
 * ── HOW PROTEUS SEARCHES (measured live, 2026-12-23) ─────────────────────────
 * Every typed word has to appear somewhere in the product as that exact run of
 * letters. Word order doesn't matter ("secret fly" finds Fly Weight | Secret
 * Weapon), but spacing, hyphens, apostrophes, accents and plurals all do:
 *     flyweight 0   ·  fly weight 6
 *     pre-roll 25   ·  preroll 249  ·  pre roll 284
 *     gummy 27      ·  gummies 51
 *     grön 1        ·  gron 7
 *
 * ── THE TRICK ────────────────────────────────────────────────────────────────
 * Because a word only has to appear INSIDE the product's text, shorter pieces
 * find everything the longer word does and more: "pre roll" matches "preroll",
 * "pre-roll" and "Pre Rolled"; "gumm" matches "gummy" and "gummies". So the
 * wording can be fixed BEFORE the search is sent, as one request, with no risk
 * of losing a result the shopper would have had.
 *
 * Knowing that "flyweight" is "fly weight" needs a word list. The shop already
 * downloads one on every load: `action=filters` lists every brand, strain and
 * category. learn() reads it as it goes past, so this costs Proteus nothing.
 *
 * ── WHAT IS NEVER TOUCHED ────────────────────────────────────────────────────
 * Plain numbers, sizes and ratios ("3 pk", "2.5mg", "1:1", "1 1/4", "#3").
 * "2.5mg" and "25mg" look alike once the punctuation is gone.
 */

type Named = { name?: string | null; productCount?: number | string | null };
export type FiltersResponse = {
  brands?: Named[] | null;
  strains?: Named[] | null;
  categories?: Named[] | null;
};

/** Words that add nothing: dropping one can only find more. */
const FILLER = new Set(["and", "the", "n", "of", "a", "an", "by", "with", "for", "in"]);

type Entry = { words: string[]; brand: boolean; count: number };

// Kept for the life of the page, not of a component: the shop remounts when a
// shopper moves between /menu and /deals, and the widget (which caches the list
// itself) doesn't ask Proteus for it again.
/** "fly" -> its entry: every single word in a brand, strain or category name. */
const single = new Map<string, Entry>();
/** "flyweight" -> ["fly","weight"]: two to four neighbouring words, joined up. */
const joined = new Map<string, Entry>();
/** "flyweight" -> its entry: whole brand names only. */
const brandNames = new Map<string, Entry>();

export const hasWords = () => single.size > 0;

/** Lower case, plain letters ("Grön" -> "gron"), straight apostrophes. */
const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019\u02bc`]/g, "'");

/** Letters and digits only: how two spellings are compared. */
const keyOf = (s: string) => s.replace(/[^a-z0-9]/g, "");

/** The words of a name from the store's list. A dot splits ("TOKE.iN") unless
 *  it's a decimal point. (No lookbehind in these patterns: Safari before 16.4
 *  can't read one, and the whole menu would fail to load.) */
const nameWords = (name: string) =>
  plain(name)
    .split(/[^a-z0-9'.]+/)
    .flatMap((w) => (/^\d*\.\d+[a-z]*$/.test(w) ? [w] : w.split(".")))
    .map((w) => w.replace(/^'+|'+$/g, ""))
    .filter((w) => keyOf(w));

/** "nick's" -> "nick": finds "Nick's" and "Nicks" alike. Short names keep their
 *  ending ("kat's"): "kat" alone would match far too much. */
const withoutPossessive = (w: string) => (/^[a-z]{4,}'s$/.test(w) ? w.slice(0, -2) : w);

/** Take in the brands, strains and categories of an `action=filters` response. */
export function learn(data: FiltersResponse | null | undefined): void {
  const lists: [Named[] | null | undefined, boolean][] = [
    [data?.brands, true],
    [data?.strains, false],
    [data?.categories, false],
  ];
  for (const [list, brand] of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const count = Number(item?.productCount) || 0;
      // "London Lemon Cake | Grape X" is two names, not one.
      for (const piece of String(item?.name ?? "").split("|")) {
        const words = nameWords(piece);
        if (brand && words.length) add(brandNames, keyOf(words.join("")), { words, brand, count });
        for (let i = 0; i < words.length; i++) {
          // "2.5": without its dot it would be a different number.
          if (words[i].includes(".")) continue;
          add(single, keyOf(words[i]), { words: [words[i]], brand, count });
          for (let n = 2; n <= 4 && i + n <= words.length; n++) {
            const run = words.slice(i, i + n);
            const key = keyOf(run.join(""));
            if (run.some((w) => w.includes(".")) || key.length < 5 || !/[a-z]/.test(key)) continue;
            add(joined, key, { words: run, brand, count });
          }
        }
      }
    }
  }
}

/** Brands win over strains of the same spelling, then the one with more products. */
function add(map: Map<string, Entry>, key: string, entry: Entry) {
  const have = map.get(key);
  if (!have || (entry.brand && !have.brand) || (entry.brand === have.brand && entry.count > have.count)) {
    map.set(key, entry);
  }
}

/** The typed words. "pre-roll" is two; "e-rig" and "ar-15" stay whole. */
const typedWords = (typed: string) =>
  plain(typed)
    .split(/[\s,|&+()"]+/)
    .flatMap((w) => (/^[a-z]{3,}(-[a-z]{3,})+$/.test(w) ? w.split("-") : [w]))
    .map((w) => w.replace(/^[.'-]+(?=[a-z])|[.'-]+$/g, ""))
    .filter((w) => keyOf(w));

/** A number, size or ratio: "3", "2.5mg", "1:1", "1/4", "#3", "20pk". */
const isMeasure = (w: string) =>
  !/[a-z]/.test(w) || /\d[.:/]\d|^[.#]\d/.test(w) || /^\d+(mg|g|oz|ml|pk|pks|ct|pc|pcs|pack|mm|in)$/.test(w);

/** Is this inside a word the store uses? Then Proteus can find it as it stands. */
function isKnown(key: string): boolean {
  if (single.has(key)) return true;
  if (key.length < 3) return false;
  for (const k of single.keys()) if (k.includes(key)) return true;
  return false;
}

/** Cut a plural back to the part both forms share. Always a shortening, so it
 *  can't lose a result. A brand that is that one word is left alone (Hashies,
 *  Munchies): "hash" would bring up every hash in the store. */
function unplural(w: string): string {
  if (!/^[a-z]{5,}$/.test(w) || brandNames.has(w)) return w;
  if (w.endsWith("ies")) {
    const stem = w.slice(0, -3);
    if (single.has(`${stem}ie`)) return `${stem}ie`; // cookies -> cookie
    return stem.length >= 4 ? stem : w; // gummies -> gumm
  }
  if (w.endsWith("y") && single.has(`${w.slice(0, -1)}ies`)) return w.slice(0, -1); // gummy -> gumm
  return /[^sui]s$/.test(w) ? w.slice(0, -1) : w; // vapes -> vape
}

/** "flywei" -> ["fly","wei"]: the start of a joined-up name, split where the
 *  name splits. null if it isn't one. */
function splitStart(key: string): string[] | null {
  if (key.length < 4 || isKnown(key)) return null;
  let best: Entry | null = null;
  for (const [k, e] of joined) {
    if (!k.startsWith(key) || key.length <= keyOf(e.words[0]).length) continue;
    if (!best || (e.brand && !best.brand) || (e.brand === best.brand && e.count > best.count)) best = e;
  }
  if (!best) return null;
  const out: string[] = [];
  let left = key;
  for (const w of best.words) {
    const k = keyOf(w);
    if (left.length <= k.length) {
      out.push(left.length === k.length ? w : left);
      break;
    }
    out.push(w);
    left = left.slice(k.length);
  }
  return out;
}

/** One typed word as Proteus will match it, or null if the store has no such word. */
function resolve(w: string): string[] | null {
  if (isMeasure(w)) return [w];
  const key = keyOf(w);
  // "prerolls" is on the list as one word, but "pre roll" finds more.
  const run = joined.get(key) ?? joined.get(keyOf(unplural(w)));
  if (run) return run.words.map((x) => unplural(withoutPossessive(x)));
  const word = single.get(key);
  // "nicks" for "nick's". Otherwise the shopper's own spelling stands.
  if (word) return [word.words[0].includes("'") ? withoutPossessive(word.words[0]) : unplural(withoutPossessive(w))];
  const start = splitStart(key);
  if (start) return start.map(withoutPossessive);
  const stem = unplural(withoutPossessive(w));
  return isKnown(keyOf(stem)) ? [stem] : null;
}

/** Fillers out (unless they are all there is) and no word twice. */
const tidy = (words: string[]) => {
  const kept = words.filter((w) => !FILLER.has(w));
  return [...new Set(kept.length ? kept : words)];
};

/** What to send Proteus for a search. The typed text itself if there is no word
 *  list yet or nothing to fix. */
export function fixSearch(typed: string): string {
  if (!hasWords()) return typed;
  const words = tidy(typedWords(typed));
  // A word not on the list may still be in a product's name or description
  // ("sleep"), so it goes as typed, less its plural.
  const out = tidy(words.flatMap((w) => resolve(w) ?? [unplural(withoutPossessive(w))]));
  return out.length ? out.join(" ") : typed;
}

/** Letters to change to turn one word into the other; swapped neighbours count
 *  as one. Stops early once past `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], before[j - 2] + 1);
      }
    }
    if (Math.min(...row) > max) return max + 1;
    [before, prev] = [prev, row];
  }
  return prev[b.length];
}

/** The store's word (or joined-up name) a misspelling was most likely meant to
 *  be. Cautious on purpose: same first letter, and one letter off, or two in a
 *  word of eight or more. */
function correct(w: string): string[] | null {
  if (!/^[a-z']+$/.test(w)) return null;
  let best: { d: number; e: Entry } | null = null;
  for (const typed of new Set([keyOf(w), keyOf(unplural(w))])) {
    if (typed.length < 5) continue;
    const max = typed.length >= 8 ? 2 : 1;
    for (const map of [single, joined]) {
      for (const [k, e] of map) {
        if (k[0] !== typed[0] || k.length < 4) continue;
        const d = distance(typed, k, max);
        if (d > max) continue;
        const better =
          !best ||
          d < best.d ||
          (d === best.d && ((e.brand && !best.e.brand) || (e.brand === best.e.brand && e.count > best.e.count)));
        if (better) best = { d, e };
      }
    }
  }
  return best ? best.e.words : null;
}

/** The longest brand name among the typed words ("fly weight" in "fly weight
 *  weed"), when there is more to the search than the brand. */
function brandIn(words: string[]): Entry | null {
  for (let n = words.length - 1; n >= 1; n--) {
    for (let i = 0; i + n <= words.length; i++) {
      const e = brandNames.get(keyOf(words.slice(i, i + n).join("")));
      if (e) return e;
    }
  }
  return null;
}

/** For a search that found NOTHING: the nearest one that might. Misspellings
 *  corrected, and words the store has nothing for left out, as long as a word it
 *  does know is left. If it knows every word but has no product with them all,
 *  just the brand that was named. `send` goes to Proteus, `show` is for the
 *  shopper to read. null when there is nothing better to try. */
export function closestSearch(typed: string): { send: string; show: string } | null {
  if (!hasWords()) return null;
  const send: string[] = [];
  const show: string[] = [];
  let known = 0;
  for (const w of tidy(typedWords(typed))) {
    const found = resolve(w);
    if (found) {
      send.push(...found);
      show.push(joined.get(keyOf(w))?.words.join(" ") ?? w);
      if (!isMeasure(w)) known++;
      continue;
    }
    const meant = correct(w);
    if (!meant) continue; // nothing like it in the store: leave it out
    send.push(...meant.map(withoutPossessive));
    show.push(meant.join(" "));
    known++;
  }
  const out = tidy(send).join(" ");
  if (known > 0 && out !== fixSearch(typed)) return { send: out, show: show.join(" ") };
  const brand = brandIn(typedWords(typed));
  if (!brand) return null;
  const words = tidy(brand.words.map(withoutPossessive)).join(" ");
  return words === fixSearch(typed) ? null : { send: words, show: brand.words.join(" ") };
}
