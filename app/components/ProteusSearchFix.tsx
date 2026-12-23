"use client";

import { useEffect } from "react";
import { closestSearch, fixSearch, hasWords, learn } from "@/lib/searchTerms";

/**
 * Makes the shop's search box work. Three jobs, all done on the shop's own
 * requests as they go past, because we can't edit Proteus's file:
 *
 * ── 1. SUGGESTIONS WHILE TYPING ──────────────────────────────────────────────
 * JSCart asks for them at
 *
 *   {baseUrl}/{client}/jscart2/api_cart_v2.cfm?action=products&search=…
 *
 * but that `jscart2/` segment doesn't exist on this store: it returns a 404 page,
 * and their handler ends in `catch(e) { /* silently fail *\/ }`, so the dropdown
 * simply never appears. Every other call uses the same file WITHOUT that segment
 * and works, so the path is corrected. (Proteus's bug, worth reporting.)
 *
 * ── 2. FINDING THINGS HOWEVER THEY'RE TYPED ──────────────────────────────────
 * Proteus only matches exact runs of letters: "flyweight" found nothing while
 * "fly weight" found the brand. So the words are put the way Proteus can match
 * them before the search is sent. lib/searchTerms.ts explains how, and why it
 * can't lose a result. The word list it needs is the brand/strain/category list
 * the shop downloads anyway (`action=filters`), read as it goes past.
 *
 * ── 3. NOTHING FOUND ─────────────────────────────────────────────────────────
 * A search that finds nothing is tried once more, as the closest thing the store
 * does have (a misspelling corrected, an unknown word left out). When that is
 * what found the products, a line under the heading says so: someone looking for
 * a brand we don't carry must not think these are it.
 *
 * ── PROTEUS'S RATE LIMIT ─────────────────────────────────────────────────────
 * One request per search, as before. The second try happens only for a search
 * that was submitted (never for suggestions) and only when it found nothing.
 *
 * The box, the heading and the page's address keep what the shopper typed. If
 * anything here fails, the request goes out as JSCart made it.
 *
 * Mounted before ProteusSortFix and ProteusCouponPrice, so theirs wrap this one:
 * they see the results of the corrected search like any other.
 */
const BROKEN = "/jscart2/api_cart_v2.cfm";
const FIXED = "/api_cart_v2.cfm";
/** How long a search waits for the word list before going out as typed. */
const WAIT_MS = 1500;
const NOTE = "hl-searchnote";

type PatchedFetch = typeof fetch & { __hlSearchPatched?: true };

/** Searches that found nothing as typed -> what found something instead. Kept
 *  with the word list for the life of the page: the widget remembers results for
 *  five minutes, so a repeat search may not come through here again. */
const instead = new Map<string, string>();

const urlOf = (input: RequestInfo | URL) =>
  typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

/** The same request to another address (method, headers and body kept). */
const readdress = (input: RequestInfo | URL, url: string) =>
  input instanceof Request ? new Request(url, input) : url;

export default function ProteusSearchFix() {
  useEffect(() => {
    const original = window.fetch as PatchedFetch;
    if (original.__hlSearchPatched) return; // StrictMode / remount guard

    let listArrived = () => {};
    const list = new Promise<void>((done) => (listArrived = done));

    const search = async (input: RequestInfo | URL, init: RequestInit | undefined, url: string, typed: string) => {
      const send = (term: string) =>
        original(readdress(input, url.replace(/([?&]search=)[^&]*/, (_, p) => p + encodeURIComponent(term))), init);

      if (!hasWords()) await Promise.race([list, new Promise((r) => setTimeout(r, WAIT_MS))]);
      const res = await send(fixSearch(typed));

      const q = new URL(url, location.href).searchParams;
      // Suggestions have no `limit`; a second page means the first found something.
      if (!res.ok || !q.has("limit") || Number(q.get("page") ?? 1) > 1) return res;
      try {
        const found = async (r: Response) => ((await r.clone().json())?.products?.length ?? 0) > 0;
        if (await found(res)) {
          instead.delete(typed);
          return res;
        }
        const closest = closestSearch(typed);
        if (!closest) return res;
        const second = await send(closest.send);
        if (!second.ok || !(await found(second))) return res;
        instead.set(typed, closest.show);
        return second;
      } catch {
        return res; // "No products found", as before
      }
    };

    const patched = ((input: RequestInfo | URL, init?: RequestInit) => {
      try {
        let url = urlOf(input);
        let next = input;
        if (url.includes(BROKEN)) {
          url = url.replace(BROKEN, FIXED);
          next = readdress(input, url);
        }
        if (/\/api_cart_v2\.cfm\?/i.test(url)) {
          const q = new URL(url, location.href).searchParams;
          const typed = q.get("search")?.trim();
          if (q.get("action") === "products" && typed) return search(next, init, url, typed);
          if (q.get("action") === "filters") {
            const out = original(next, init);
            out
              .then((res) => (res.ok ? res.clone().json() : null))
              .then(learn)
              .catch(() => {
                /* no word list: searches go out as typed */
              })
              .finally(listArrived);
            return out;
          }
        }
        return original(next, init);
      } catch {
        // Never let this wrapper break a request.
        return original(input, init);
      }
    }) as PatchedFetch;

    patched.__hlSearchPatched = true;
    window.fetch = patched;

    // The "Showing results for" line. JSCart redraws everything on each search,
    // which takes the line with it; the heading says which search is on screen.
    const drawNote = () => {
      const shop = document.getElementById("proteus_shop");
      const heading = shop?.querySelector(".proteus-featured-header");
      const typed = heading?.firstElementChild?.textContent?.match(/Results for “(.*)”/)?.[1].trim();
      const shown = typed ? instead.get(typed) : undefined;
      const text = shown ? `No exact match for “${typed}”. Showing results for “${shown}”.` : null;
      const have = shop?.querySelector(`.${NOTE}`);
      if (have?.textContent === (text ?? undefined)) return;
      have?.remove();
      if (!heading || !text) return;
      const note = document.createElement("p");
      note.className = NOTE;
      note.setAttribute("role", "status");
      note.textContent = text;
      heading.after(note);
    };
    let observer: MutationObserver | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const watch = (tries = 0) => {
      const shop = document.getElementById("proteus_shop");
      if (shop) {
        observer = new MutationObserver(drawNote);
        observer.observe(shop, { childList: true, subtree: true });
        drawNote();
      } else if (tries < 120) timer = setTimeout(watch, 250, tries + 1);
    };
    watch();

    return () => {
      clearTimeout(timer);
      observer?.disconnect();
      // Only hand back if nobody wrapped fetch after us.
      if (window.fetch === patched) window.fetch = original;
    };
  }, []);

  return null;
}
