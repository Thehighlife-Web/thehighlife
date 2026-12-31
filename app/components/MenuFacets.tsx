"use client";

import { useEffect } from "react";
import {
  CANNABINOIDS, STRAINS, TERPENES, countFacets, facetLabel, facetsOf, facetValue, isStrain, isTerp, joinSorted,
  labelOf, matches, parseFacets, splitIds, toggle, type Facet, type FacetProduct,
} from "@/lib/facets";
import { sortProducts } from "@/lib/sortProducts";
import { eligibleSellers, type SellerProduct } from "@/lib/topSellers";

/**
 * Filter the menu by strain type (Sativa / Indica / Hybrid), by cannabinoid
 * (THC, CBD, CBN, CBG, CBC, THCV) and by terpene (Limonene, Myrcene, …). /menu
 * and the kiosk. What each product counts as is decided in lib/facets.ts;
 * terpenes come by product id from our /api/terps, since the shop's own lists
 * don't carry them. Until that loads (or if it can't) there is no terpene group.
 *
 * ── WHERE THE CHOICE LIVES ───────────────────────────────────────────────────
 * In JSCart's own `strain` filter, as "sativa.cbn". This site hides JSCart's
 * Strains dropdown (~470 strain names), so the slot is free, and JSCart already
 * does everything else with it: keeps it in the page address (#…&strain=sativa),
 * so Back, reload and a shared link work; keeps it across sorting; clears it with
 * the other filters.
 *
 * ── WHERE THE PRODUCTS COME FROM ─────────────────────────────────────────────
 * Proteus doesn't know these filters, so a request that carries one is answered
 * here:
 *   - inside a category, brand, search, deal or sale: the same list WITHOUT the
 *     filter, narrowed down. That list is nearly always the one already on
 *     screen, so turning filters on and off there asks Proteus for nothing.
 *   - across the whole store: Proteus has no "everything" list, so the matching
 *     ids come from our /api/deal-map (which sorts the catalog it reads anyway)
 *     and the products themselves from Proteus's ids lookup, with live stock and
 *     the shopper's own prices. One request; up to three for a list of over
 *     ~390 products, since Proteus refuses longer addresses. Shown 20 at a time.
 * Both are kept for five minutes, as JSCart does with its own lists.
 *
 * ── ON SCREEN ────────────────────────────────────────────────────────────────
 *   computer       groups of buttons in the sidebar under Filter By, applied at
 *                  once; what's on is repeated above the products.
 *   phone, kiosk   a row to swipe right above the products, applied at once; and
 *                  the same groups in the Filters panel, where the choice waits
 *                  for "Show 42 results" so several can be picked in one go.
 * Terpenes fold away, closed at first: eight more buttons would push the
 * category list off the screen.
 * Every button says how many products it would show. SidebarFilters calls
 * paintFacets after each JSCart redraw, so the two place things in one pass.
 *
 * Mounted between ProteusSearchFix and ProteusSortFix: a search is corrected
 * before it is narrowed here, and prices and names are put in order afterwards.
 */
const BOX = "hl-facets";
const BAR = "hl-facet-bar";
const TITLE = "hl-facet-title";
const RESET = "hl-facet-reset";
const RETRY = "hl-facet-retry";
const STATUS = "hl-facet-status";
const FOLD = "hl-facet-fold";
const KEEP_MS = 5 * 60_000;
/** Proteus answers 404 past 2,048 characters after the "?". */
const MAX_QUERY = 2000;

type Filters = {
  category?: string | number;
  brand?: string | number;
  strain?: string;
  search?: string;
  startswith?: string;
  coupon?: string | number;
  onsale?: boolean;
  whatsnew?: boolean;
  websiteFilters?: (string | number)[];
  sortby?: string;
};
type FilterByCategory = ((id: string | number) => unknown) & { __hlKeepsFacets?: true };
type Widget = {
  getFilters?: () => Filters;
  filterByStrain?: (value: string) => unknown;
  filterByCategory?: FilterByCategory;
  showAllCategories?: () => unknown;
};
type Item = FacetProduct & SellerProduct;
type Payload = {
  success?: boolean;
  products?: Item[];
  pagination?: { hasMore?: boolean };
  [key: string]: unknown;
};
type PatchedFetch = typeof fetch & { __hlFacetsPatched?: true };

const widget = () => window.ProteusWidget as Widget | undefined;

/** Off on /deals and the homepage row, which mount the same shop without this. */
let enabled = false;
/** What's ticked in the open Filters panel but not applied yet. */
let draft: Facet[] | null = null;
/** Put the keyboard focus back on this button once JSCart has redrawn. */
let refocus: { box: string; facet: string; until: number } | null = null;
let barScroll = 0;
/** The Terpenes group is unfolded. null = not touched yet: open only if one is on. */
let unfolded: boolean | null = null;

// ── What is in each list ───────────────────────────────────────────────────────

/** The whole store: product id -> what it counts as (from /api/deal-map). */
let store: Map<number, Facet[]> | null = null;
let storeRequest: Promise<Map<number, Facet[]> | null> | null = null;
/** Lists that couldn't be loaded, so the page doesn't claim "nothing matches". */
const failed = new Set<string>();
/** Store-wide lists load one after another: two quick taps can't cross, and
 *  Proteus is never asked for both at once. */
let queue: Promise<unknown> = Promise.resolve();
/** Terpenes by product id (from /api/terps). */
let terps: Map<number, Facet[]> | null = null;
let terpsRequest: Promise<void> | null = null;

type Row = { id: number; has: Facet[] };
/** Everything on each list seen so far, unfiltered, for the counts. */
const lists = new Map<string, Row[]>();

const withTerps = (id: number, has: Facet[]) => {
  const more = terps?.get(id);
  return more ? [...has, ...more] : has;
};
/** Everything a product counts as, terpenes included. */
const allOf = (p: Item) => withTerps(Number(p.id), facetsOf(p));

/** The list on screen, ready to count. Kept until it changes: a redraw asks several times. */
let counted: { from: unknown; terps: unknown; rows: Facet[][] } | null = null;
function rowsOf(name: string): Facet[][] | undefined {
  const from = name ? lists.get(name) : store;
  if (!from) return undefined;
  if (counted?.from !== from || counted.terps !== terps) {
    const rows = from instanceof Map ? [...from].map(([id, has]) => withTerps(id, has)) : from.map((r) => withTerps(r.id, r.has));
    counted = { from, terps, rows };
  }
  return counted.rows;
}

type Kept<T> = Map<string, { at: number; value: T }>;
const bodies: Kept<Payload> = new Map();
const wholeLists: Kept<{ data: Payload; products: Item[] }> = new Map();

function recall<T>(from: Kept<T>, key: string): T | undefined {
  const hit = from.get(key);
  return hit && Date.now() - hit.at < KEEP_MS ? hit.value : undefined;
}
function keep<T>(into: Kept<T>, key: string, value: T, max: number): void {
  into.delete(key);
  into.set(key, { at: Date.now(), value });
  for (const old of into.keys()) {
    if (into.size <= max) break;
    into.delete(old);
  }
}

/** Which list a request or the current view is on, whatever its sort or filter.
 *  "" is the whole store: the front page, and Top Sellers (category 0). */
const listName = (parts: unknown[]) => (parts.some(Boolean) ? parts.map((p) => String(p || "")).join("\n") : "");
const viewList = (f: Filters) =>
  listName([
    String(f.category ?? "") === "0" ? "" : f.category, f.brand, f.search, f.startswith, f.coupon,
    f.onsale ? 1 : 0, f.whatsnew ? 1 : 0, (f.websiteFilters ?? []).join(","),
  ]);
const requestList = (q: URLSearchParams) =>
  listName([
    q.get("cat") === "0" ? "" : q.get("cat"), q.get("brand"), q.get("search"), q.get("startswith"), q.get("coupon"),
    Number(q.get("onsale")), Number(q.get("whatsnew")), q.get("filterID"),
  ]);

const viewName = (list: string, picked: Facet[], sortby?: string | null) => [list, facetValue(picked), sortby ?? ""].join("\n");

function repaint(): void {
  const shop = document.getElementById("proteus_shop");
  if (shop) paintFacets(shop);
}

/** { sativa: [ids], … } from our own server, turned round: id -> what it has. */
async function loadIds(url: string, field: string): Promise<Map<number, Facet[]>> {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  const groups = ((await res.json()) as Record<string, Record<string, unknown> | undefined>)[field] ?? {};
  const found = new Map<number, Facet[]>();
  for (const [name, ids] of Object.entries(groups)) {
    const facet = parseFacets(name)?.[0];
    if (!facet || !Array.isArray(ids)) continue;
    for (const raw of ids) {
      const id = Number(raw);
      if (Number.isSafeInteger(id) && id > 0) found.set(id, [...(found.get(id) ?? []), facet]);
    }
  }
  if (!found.size) throw new Error(`${url} is empty`);
  return found;
}

function loadStore(): Promise<Map<number, Facet[]> | null> {
  storeRequest ??= loadIds("/api/deal-map", "facets")
    .then((found) => {
      store = found;
      repaint();
      return found;
    })
    .catch(() => {
      storeRequest = null; // ask again next time
      return null;
    });
  return storeRequest;
}

function loadTerps(): Promise<void> {
  terpsRequest ??= loadIds("/api/terps", "terps")
    .then((found) => {
      terps = found;
      repaint();
    })
    .catch(() => {
      terpsRequest = null;
    });
  return terpsRequest;
}

// ── Answering the shop's requests ──────────────────────────────────────────────

const urlOf = (input: RequestInfo | URL) =>
  typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
const readdress = (input: RequestInfo | URL, url: string) => (input instanceof Request ? new Request(url, input) : url);

/** Same address AND same sign-in: member prices must never leak between the two. */
const keyOf = (url: string, input: RequestInfo | URL, init?: RequestInit) =>
  url + JSON.stringify([...new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))]);

const answer = (data: Payload) =>
  new Response(JSON.stringify(data), { headers: { "content-type": "application/json; charset=utf-8" } });

function noteList(q: URLSearchParams, key: string, data: Payload | null): void {
  if (!data?.success || !Array.isArray(data.products) || data.pagination?.hasMore) return;
  keep(bodies, key, data, 6);
  const name = requestList(q);
  if (name) lists.set(name, data.products.map((p) => ({ id: Number(p.id), has: facetsOf(p) })));
  repaint();
}

async function narrowed(send: typeof fetch, input: RequestInfo | URL, init: RequestInit | undefined, url: string, picked: Facet[]) {
  const q = new URL(url, location.href).searchParams;
  const page = Number(q.get("page")) || 1;
  const key = keyOf(url, input, init);
  let data = recall(bodies, key);
  if (!data) {
    data = (await (await send(readdress(input, url), init)).json()) as Payload;
    // Proteus sends a list whole today. If it ever starts paging, ask for all of it.
    if (data.pagination?.hasMore) {
      const all = url.replace(/([?&]limit=)\d+/, (_, name) => `${name}5000`);
      data = (await (await send(readdress(input, all), init)).json()) as Payload;
    }
    if (!data.success || !Array.isArray(data.products)) throw new Error("no list");
    noteList(q, key, data);
  }
  const products = page > 1 ? [] : (data.products ?? []).filter((p) => matches(allOf(p), picked));
  return answer({ ...data, products, count: products.length, pagination: undefined });
}

async function storeWide(send: typeof fetch, input: RequestInfo | URL, init: RequestInit | undefined, url: string, picked: Facet[]) {
  const at = new URL(url, location.href);
  const q = at.searchParams;
  const page = Number(q.get("page")) || 1;
  const limit = Number(q.get("limit")) || 20;
  const sortby = q.get("sortby") ?? "";
  for (const name of ["cat", "page", "limit", "ids"]) q.delete(name);
  const all = store ?? (await loadStore());
  if (!all) throw new Error("the store's list isn't available");
  const ids = [...all].filter(([id, has]) => matches(withTerps(id, has), picked)).map(([id]) => id);

  // By its products, not the choice: Sativa and Sativa + THC are the same list.
  const key = keyOf(`${at.href}#${ids.join()}`, input, init);
  let list = recall(wholeLists, key);
  if (!list) {
    const wanted = new Set(ids);
    const parts: Item[][] = [];
    let data: Payload = { success: true };
    // One after the other, never a burst at Proteus. The commas stay commas:
    // written as %2C they'd triple in length.
    for (const some of splitIds(ids, MAX_QUERY - at.search.length - "&ids=".length)) {
      const res = await send(readdress(input, `${at.href}&ids=${some}`), init);
      const part = res.ok ? ((await res.json()) as Payload) : null;
      if (!part?.success || !Array.isArray(part.products)) throw new Error(`Proteus ${res.status}`);
      data = part;
      // The ids lookup is made for favorites and includes sold-out products.
      parts.push(eligibleSellers(part.products, Infinity, wanted).filter((p) => matches(allOf(p), picked)));
    }
    list = { data, products: sortProducts(joinSorted(parts, sortby), sortby) };
    keep(wholeLists, key, list, 4);
  }

  const total = list.products.length;
  const products = list.products.slice((page - 1) * limit, page * limit);
  return answer({
    ...list.data,
    products,
    count: products.length,
    pagination: { page, totalCount: total, totalPages: Math.ceil(total / limit), hasMore: page * limit < total } as Payload["pagination"],
  });
}

function patch(original: typeof fetch): PatchedFetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = urlOf(input);
    if (!/\/api_cart_v2\.cfm\?/i.test(url) || !/[?&]action=products(&|$)/.test(url)) return original(input, init);
    const q = new URL(url, location.href).searchParams;
    const picked = parseFacets(q.get("strain"));

    if (!picked) {
      const res = await original(input, init);
      // An ordinary list going past (suggestions have no `limit`): remember it.
      if (res.ok && q.has("limit") && !q.has("ids") && !q.get("strain") && (Number(q.get("page")) || 1) === 1) {
        res
          .clone()
          .json()
          .then((data) => noteList(q, keyOf(url, input, init), data))
          .catch(() => {
            /* no counts for this list; the list itself is untouched */
          });
      }
      return res;
    }

    const plain = url.replace(/&strain=[^&#]*/i, "");
    const list = requestList(q);
    const name = viewName(list, picked, q.get("sortby"));
    try {
      if (!terps && picked.some(isTerp)) await loadTerps();
      if (!terps && picked.some(isTerp)) throw new Error("no terpenes");
      let res: Response;
      if (list) res = await narrowed(original, input, init, plain, picked);
      else {
        const mine = queue.then(() => storeWide(original, input, init, plain, picked));
        queue = mine.catch(() => undefined);
        res = await mine;
      }
      failed.delete(name);
      return res;
    } catch {
      // Never answer "Sativa" with products that aren't: show none and say why.
      failed.add(name);
      return answer({ success: true, products: [], count: 0 });
    }
  }) as PatchedFetch;
}

// ── Choosing ───────────────────────────────────────────────────────────────────

const current = (): Facet[] => parseFacets(widget()?.getFilters?.()?.strain) ?? [];

/** How many of these filters are on (the number on the phone's Filters button). */
export const activeFacetCount = () => (enabled ? current().length : 0);

/** A view opened through the page address, the way JSCart's own Back does. */
function open(view: Record<string, string | number | undefined>): void {
  const p = new URLSearchParams({ view: "products" });
  for (const [name, value] of Object.entries(view)) if (value) p.set(name, String(value));
  location.hash = p.toString();
}

function show(picked: Facet[], brand?: string): void {
  const w = widget();
  const f = w?.getFilters?.();
  if (!w || !f) return;
  draft = null;
  document.body.style.overflow = ""; // the redraw closes the panel; JSCart doesn't unlock the page
  const strain = facetValue(picked);
  const next = { ...f, brand: brand ?? f.brand };
  if (!strain && !next.category && !viewList(next)) {
    w.showAllCategories?.();
  } else if (brand === undefined && !f.coupon) {
    w.filterByStrain?.(strain);
  } else {
    // JSCart's filterByStrain and filterByBrand both drop the deal being looked at.
    open({
      cat: f.category, brand: next.brand, strain, filterID: (f.websiteFilters ?? []).join(","), search: f.search,
      startswith: f.startswith, onsale: f.onsale ? 1 : "", whatsnew: f.whatsnew ? 1 : "", coupon: f.coupon, sort: f.sortby,
    });
  }
}

/** "Show results" in the Filters panel. False: nothing was changed, just close it. */
export function applyFacetDraft(): boolean {
  if (!enabled || !draft || facetValue(draft) === facetValue(current())) {
    draft = null;
    return false;
  }
  show(draft);
  return true;
}

/** "Clear all" in the Filters panel. False: there was nothing of ours to clear. */
export function clearFacets(): boolean {
  if (!enabled || current().length === 0) {
    draft = null;
    return false;
  }
  show([], "");
  return true;
}

// ── Drawing ────────────────────────────────────────────────────────────────────

const GROUPS: { name: string; options: readonly { id: Facet; scent?: string }[] }[] = [
  { name: "Strain type", options: STRAINS },
  { name: "Cannabinoids", options: CANNABINOIDS },
  { name: "Terpenes", options: TERPENES },
];
const OPTIONS = GROUPS.flatMap((g) => g.options.map((o) => o.id));
const SCENTS = new Map<Facet, string>(TERPENES.map((t) => [t.id, t.scent]));

function button(f: Facet, scent?: string): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "hl-facet";
  b.dataset.facet = f;
  const name = document.createElement("span");
  name.textContent = labelOf(f);
  b.append(name);
  if (scent) {
    const smell = document.createElement("i");
    smell.textContent = scent;
    b.append(smell);
  }
  b.append(document.createElement("small"));
  return b;
}

/** Writes only what changed, so the observer settles and the focus stays put. */
function sync(b: HTMLButtonElement, on: boolean, count: number | undefined): void {
  const pressed = String(on);
  if (b.getAttribute("aria-pressed") !== pressed) b.setAttribute("aria-pressed", pressed);
  const off = count === 0 && !on;
  if (b.disabled !== off) b.disabled = off;
  const small = b.querySelector("small");
  const text = count === undefined ? "" : String(count);
  if (small && small.textContent !== text) small.textContent = text;
  const f = b.dataset.facet as Facet;
  const name = [labelOf(f), SCENTS.get(f)].filter(Boolean).join(", ");
  const label = count === undefined ? name : `${name}, ${count} product${count === 1 ? "" : "s"}`;
  if (b.getAttribute("aria-label") !== label) b.setAttribute("aria-label", label);
}

const buttonsIn = (el: Element) => Array.from(el.querySelectorAll<HTMLButtonElement>(".hl-facet"));

/** The groups of buttons (sidebar, Filters panel). */
function buildBox(): HTMLElement {
  const box = document.createElement("div");
  box.className = BOX;
  for (const { name, options } of GROUPS) {
    const group = document.createElement("div");
    group.className = "hl-facet-group";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", name);
    const folds = options.some((o) => isTerp(o.id));
    const heading = document.createElement(folds ? "button" : "div");
    heading.className = "hl-facet-name";
    heading.textContent = name;
    const tiles = document.createElement("div");
    tiles.className = "hl-facet-tiles";
    tiles.append(...options.map((o) => button(o.id, o.scent)));
    group.append(heading, tiles);
    if (folds) {
      group.classList.add("hl-facet-terps");
      heading.classList.add(FOLD);
      heading.setAttribute("type", "button");
      heading.setAttribute("aria-controls", "hl-facet-terps");
      const body = document.createElement("div");
      body.id = "hl-facet-terps";
      const note = document.createElement("p");
      note.className = "hl-facet-note";
      note.textContent = "Top 3 from the lab report. Some products aren’t included.";
      body.append(tiles, note);
      group.append(body);
    }
    box.append(group);
  }
  return box;
}

function paintBox(shop: HTMLElement, on: Facet[], rows: Facet[][] | undefined): void {
  const sidebar = shop.querySelector("#proteus-sidebar");
  const panel = sidebar?.querySelector(".hl-phone-filters");
  const side = panel ? null : sidebar?.querySelector(".hl-side-filters");
  let box = shop.querySelector<HTMLElement>(`.${BOX}`);
  // Nothing here has a strain or a cannabinoid (Accessories): no buttons.
  const empty = !!rows && on.length === 0 && !rows.some((has) => has.length > 0);
  if ((!panel && !side) || empty) {
    box?.remove();
    return;
  }
  box ??= buildBox();
  if (panel) {
    // First in the panel, above Brand.
    const section = panel.querySelector(":scope > .hl-pf-section");
    if (section?.previousElementSibling !== box) panel.insertBefore(box, section);
  } else if (side && side.nextElementSibling !== box) side.after(box);

  const picked = panel ? (draft ?? on) : on;
  const counts = rows && countFacets(rows, picked);

  // No terpenes known, or none in this list (Accessories, most edibles): no group.
  const group = box.querySelector<HTMLElement>(".hl-facet-terps")!;
  const chosen = picked.filter(isTerp).length;
  const hide = !chosen && !(terps && rows?.some((has) => has.some(isTerp)));
  if (group.hidden !== hide) group.hidden = hide;
  const open = unfolded ?? chosen > 0;
  const fold = group.querySelector<HTMLElement>(`.${FOLD}`)!;
  const title = chosen ? `Terpenes (${chosen})` : "Terpenes";
  if (fold.textContent !== title) fold.textContent = title;
  if (fold.getAttribute("aria-expanded") !== String(open)) {
    fold.setAttribute("aria-expanded", String(open));
    group.querySelector<HTMLElement>("#hl-facet-terps")!.hidden = !open;
  }

  for (const b of buttonsIn(box)) {
    const f = b.dataset.facet as Facet;
    sync(b, picked.includes(f), counts?.[f]);
  }
  const apply = panel?.querySelector(".hl-pf-apply");
  if (apply) {
    const n = rows?.filter((has) => matches(has, picked)).length;
    const text = n === undefined || picked.length === 0 ? "Show results" : `Show ${n} result${n === 1 ? "" : "s"}`;
    if (apply.textContent !== text) apply.textContent = text;
  }
}

/** The row above the products: everything on phones and the kiosk, what's on otherwise. */
function paintBar(shop: HTMLElement, on: Facet[], rows: Facet[][] | undefined, drawer: boolean): void {
  const main = shop.querySelector<HTMLElement>(".proteus-main");
  const results = main?.querySelector<HTMLElement>(".proteus-products-grid, .proteus-no-results");
  let heading = main?.querySelector<HTMLElement>(".proteus-featured-header") ?? null;

  // JSCart gives a store-wide strain list no heading of its own.
  if (!heading && on.length && results?.matches(".proteus-products-grid")) {
    heading = document.createElement("div");
    heading.className = `proteus-featured-header ${TITLE}`;
    const h1 = document.createElement("h1");
    h1.className = "proteus-category-heading";
    // As JSCart writes its own headings; the size comes from the row around it.
    h1.style.cssText = "margin:0;padding:0;font:inherit;color:inherit;letter-spacing:inherit;text-transform:inherit";
    h1.textContent = facetLabel(on);
    heading.append(h1);
    results.before(heading);
  }

  // Skipped: what would show nothing, and a cannabinoid everything showing already
  // has (THC, among flower). The panel lists them all.
  const counts = rows && countFacets(rows, on);
  const now = rows?.filter((has) => matches(has, on)).length ?? Infinity;
  const shown = OPTIONS
    .filter((f) => on.includes(f) || (drawer && (!counts || (counts[f] > 0 && (isStrain(f) || counts[f] < now)))));

  let bar = shop.querySelector<HTMLElement>(`.${BAR}`);
  if (!main || shown.length === 0 || (!heading && !results)) {
    bar?.remove();
    return;
  }
  if (!bar) {
    bar = document.createElement("div");
    bar.className = BAR;
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Filter by strain type, cannabinoid and terpene");
  }
  const have = buttonsIn(bar).map((b) => b.dataset.facet).join();
  if (have !== shown.join()) {
    bar.replaceChildren(...shown.map((f) => button(f)));
  }
  for (const b of buttonsIn(bar)) sync(b, on.includes(b.dataset.facet as Facet), counts?.[b.dataset.facet as Facet]);

  const clear = bar.querySelector(`.${RESET}`);
  if (on.length > 1 && !clear) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = RESET;
    b.textContent = "Clear";
    b.setAttribute("aria-label", "Clear strain, cannabinoid and terpene filters");
    bar.append(b);
  } else if (on.length < 2) clear?.remove();

  const after = heading ?? null;
  if (after ? after.nextElementSibling !== bar : results?.previousElementSibling !== bar) {
    if (after) after.after(bar);
    else results?.before(bar);
    bar.scrollLeft = barScroll;
    // Opened from a link: what's on may be past the edge of a phone.
    const first = bar.querySelector('[aria-pressed="true"]')?.getBoundingClientRect();
    const edge = bar.getBoundingClientRect();
    if (first && (first.right > edge.right || first.left < edge.left)) bar.scrollLeft += first.left - edge.left - 16;
  }
}

/** JSCart's empty page says only "No products found", and its button also leaves the category. */
function paintNothing(shop: HTMLElement, on: Facet[], broken: boolean): void {
  const none = shop.querySelector<HTMLElement>(".proteus-main .proteus-no-results");
  if (!none || on.length === 0 || none.querySelector(`.${RESET}, .${RETRY}`)) return;
  const words = none.querySelector("p");
  if (words) {
    words.textContent = broken ? "We couldn’t load this list right now." : `Nothing here matches ${facetLabel(on)}.`;
  }
  const b = document.createElement("button");
  b.type = "button";
  b.className = `proteus-clear-filters ${broken ? RETRY : RESET}`;
  b.textContent = broken ? "Try again" : "Clear these filters";
  const theirs = none.querySelector(".proteus-clear-filters");
  if (theirs) theirs.replaceWith(b);
  else none.append(b);
}

/** Puts the buttons where they belong after a redraw (called by SidebarFilters). */
export function paintFacets(shop: HTMLElement, drawer = drawerNow): void {
  drawerNow = drawer;
  const f = enabled ? widget()?.getFilters?.() : undefined;
  if (!f || !shop.querySelector(".proteus-main")) return;
  if (!shop.querySelector("#proteus-sidebar.mobile-open")) draft = null;
  const on = parseFacets(f.strain) ?? [];
  const name = viewList(f);
  const rows = rowsOf(name);
  paintBox(shop, on, rows);
  paintBar(shop, on, rows, drawer);
  const broken = failed.has(viewName(name, on, f.sortby));
  paintNothing(shop, on, broken);

  const status = document.getElementById(STATUS);
  const n = rows?.filter((has) => matches(has, on)).length;
  const text = on.length && n !== undefined && !broken ? `${n} product${n === 1 ? "" : "s"}: ${facetLabel(on)}` : "";
  if (status && status.textContent !== text) status.textContent = text;

  if (refocus) {
    const b = shop.querySelector<HTMLElement>(`.${refocus.box} [data-facet="${refocus.facet}"]`);
    if (Date.now() > refocus.until) refocus = null;
    else if (b && document.activeElement === document.body) b.focus({ preventScroll: true });
  }
}
let drawerNow = false;

export default function MenuFacets() {
  useEffect(() => {
    enabled = true;
    const original = window.fetch as PatchedFetch;
    let patched: PatchedFetch | null = null;
    if (!original.__hlFacetsPatched) {
      patched = patch(original);
      patched.__hlFacetsPatched = true;
      window.fetch = patched;
    }
    void loadStore();
    void loadTerps();

    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest?.("#proteus_shop")) return;
      const fold = target.closest(`.${FOLD}`);
      if (fold) {
        unfolded = fold.getAttribute("aria-expanded") !== "true";
        repaint();
        return;
      }
      const b = target.closest<HTMLButtonElement>(".hl-facet");
      if (b && !b.disabled) {
        const f = b.dataset.facet as Facet;
        if (b.closest(".hl-phone-filters")) {
          draft = toggle(draft ?? current(), f);
          repaint();
          return;
        }
        const bar = b.closest(`.${BAR}`);
        refocus = { box: bar ? BAR : BOX, facet: f, until: Date.now() + 4000 };
        show(toggle(current(), f));
      } else if (target.closest(`.${RESET}`)) show([]);
      // JSCart has kept the empty answer; a reload asks again and keeps the choice.
      else if (target.closest(`.${RETRY}`)) location.reload();
    };
    document.addEventListener("click", onClick);

    // Opening or closing the panel by its own buttons drops a choice that was
    // never applied. Next tick: JSCart's own handler has to run first.
    const onPanel = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.closest?.(".proteus-mobile-filter-btn, .proteus-mobile-filter-close")) return;
      setTimeout(() => {
        draft = null;
        repaint();
      });
    };
    document.addEventListener("click", onPanel, true);

    // Picking a brand applies at once and closes the panel; take a waiting
    // choice along instead of losing it. Capture phase: before JSCart's onchange.
    const onBrand = (e: Event) => {
      const select = e.target as HTMLSelectElement | null;
      if (select?.id !== "proteus-brand-filter" || !select.closest(".hl-phone-filters")) return;
      if (!draft || facetValue(draft) === facetValue(current())) return;
      e.stopPropagation();
      show(draft, select.value);
    };
    document.addEventListener("change", onBrand, true);

    const onScroll = (e: Event) => {
      const el = e.target as HTMLElement | null;
      if (el?.classList?.contains(BAR) && el.isConnected) barScroll = el.scrollLeft;
    };
    document.addEventListener("scroll", onScroll, true); // scroll doesn't bubble; capture it

    // Sativa, then Flower, should mean sativa flower. JSCart's filterByCategory
    // drops the strain slot, so with a filter on, open the category through the
    // page address instead. The shop's inline handlers look the function up by
    // name when tapped, so they pick this up. The widget may load after us.
    let restore: (() => void) | null = null;
    const keepOnCategory = () => {
      const w = widget();
      const theirs = w?.filterByCategory;
      if (!w || !theirs) return false;
      if (theirs.__hlKeepsFacets) return true;
      const ours: FilterByCategory = Object.assign(
        (id: string | number) => {
          const strain = facetValue(current());
          if (!strain || !Number(id)) return theirs.call(w, id);
          document.body.style.overflow = "";
          return open({ cat: id, strain, sort: w.getFilters?.().sortby });
        },
        { __hlKeepsFacets: true as const },
      );
      w.filterByCategory = ours;
      restore = () => {
        if (w.filterByCategory === ours) w.filterByCategory = theirs;
      };
      repaint();
      return true;
    };
    let tries = 0;
    const timer = setInterval(() => {
      if (keepOnCategory() || tries++ > 400) clearInterval(timer);
    }, 150);

    return () => {
      enabled = false;
      clearInterval(timer);
      restore?.();
      document.removeEventListener("click", onClick);
      document.removeEventListener("click", onPanel, true);
      document.removeEventListener("change", onBrand, true);
      document.removeEventListener("scroll", onScroll, true);
      // Only hand back if nobody wrapped fetch after us.
      if (patched && window.fetch === patched) window.fetch = original;
    };
  }, []);

  return <p id={STATUS} className="sr-only" role="status" />;
}
