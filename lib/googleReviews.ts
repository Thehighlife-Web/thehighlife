import { googlePlaceId, googleReviewsQuery, hiddenReviewNames } from "@/data/site";

/**
 * The store's Google rating and reviews, for the homepage "Reviews from those
 * who escaped to The High Life" section (app/components/Reviews.tsx).
 *
 * Google Places API (New), server side only. The key is GOOGLE_PLACES_API_KEY in
 * Netlify's environment variables (and .env.local); it never reaches the browser.
 * No key, or any error -> null, and the section simply isn't shown.
 *
 * ── WHAT GOOGLE GIVES US ─────────────────────────────────────────────────────
 * Place Details returns the overall rating, the review count, Maps links, and at
 * most 5 reviews that Google picks. We show the 4 and 5 star ones, unedited,
 * with the author's name linked to their Google profile and a "Google Maps"
 * credit, as Google's display rules require. Any review can be pulled from the
 * site by its author's name: hiddenReviewNames in data/site.ts.
 *
 * ── COST ─────────────────────────────────────────────────────────────────────
 * Reviews are an Enterprise field (about 1,000 free calls a month). Cached for an
 * hour, so at most ~720 calls a month: inside the free allowance. If
 * googlePlaceId is empty the id is looked up by name + address with Text Search
 * (IDs only, a free SKU) and cached indefinitely — place IDs may be stored.
 */

const API = "https://places.googleapis.com/v1";
const REVALIDATE_SECONDS = 3600;

export type GoogleReview = {
  author: string;
  authorUri?: string;
  photoUri?: string;
  rating: number;
  when: string;
  text: string;
  uri?: string;
};

export type GoogleReviews = {
  rating: number;
  count: number;
  mapsUri?: string;
  writeReviewUri?: string;
  reviews: GoogleReview[];
};

type ApiReview = {
  rating?: number;
  relativePublishTimeDescription?: string;
  text?: { text?: string };
  originalText?: { text?: string };
  authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
  googleMapsUri?: string;
};
type ApiPlace = {
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  googleMapsLinks?: { writeAReviewUri?: string; reviewsUri?: string };
  reviews?: ApiReview[];
};

async function findPlaceId(key: string): Promise<string | null> {
  if (googlePlaceId) return googlePlaceId;
  const res = await fetch(`${API}/places:searchText`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "places.id",
    },
    body: JSON.stringify({ textQuery: googleReviewsQuery }),
    next: { revalidate: false },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { places?: { id?: string }[] };
  return data.places?.[0]?.id ?? null;
}

export async function getGoogleReviews(): Promise<GoogleReviews | null> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return null;
  try {
    const placeId = await findPlaceId(key);
    if (!placeId) return null;
    const res = await fetch(`${API}/places/${encodeURIComponent(placeId)}`, {
      headers: {
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "rating,userRatingCount,googleMapsUri,googleMapsLinks,reviews",
      },
      next: { revalidate: REVALIDATE_SECONDS },
    });
    if (!res.ok) return null;
    const place = (await res.json()) as ApiPlace;

    const hidden = new Set(hiddenReviewNames.map((n) => n.trim().toLowerCase()));
    const reviews: GoogleReview[] = (place.reviews ?? [])
      .map((r) => ({
        author: r.authorAttribution?.displayName?.trim() || "Google user",
        authorUri: r.authorAttribution?.uri,
        photoUri: r.authorAttribution?.photoUri,
        rating: Math.round(Number(r.rating) || 0),
        when: r.relativePublishTimeDescription || "",
        text: (r.originalText?.text || r.text?.text || "").trim(),
        uri: r.googleMapsUri,
      }))
      .filter((r) => r.rating >= 4 && r.text && !hidden.has(r.author.toLowerCase()));

    if (!place.rating || !reviews.length) return null;
    return {
      rating: place.rating,
      count: place.userRatingCount ?? 0,
      mapsUri: place.googleMapsLinks?.reviewsUri || place.googleMapsUri,
      writeReviewUri: place.googleMapsLinks?.writeAReviewUri,
      reviews,
    };
  } catch {
    return null;
  }
}
