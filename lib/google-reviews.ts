export type GoogleReview = {
  name: string;
  authorUrl: string;
  photo: string;
  rating: number;
  text: string;
  time: string;
  url: string;
};

export type GoogleReviews = {
  rating: number;
  count: number;
  reviews: GoogleReview[];
  readUrl: string;
  writeUrl: string;
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function string(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function stars(value: unknown): value is number {
  return typeof value === "number" && value >= 1 && value <= 5;
}

function googleUrl(value: unknown, photo = false) {
  if (typeof value !== "string" || !URL.canParse(value)) return "";
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port) return "";
  if (photo) return /^lh\d+\.googleusercontent\.com$/.test(url.hostname) ? url.href : "";
  if (url.hostname === "maps.google.com" || url.hostname === "maps.app.goo.gl") return url.href;
  return url.hostname === "www.google.com" && url.pathname.startsWith("/maps/") ? url.href : "";
}

/** Preserve Google's relevance order, original wording and full rating distribution. */
export function normalizeGoogleReviews(payload: unknown): GoogleReviews | null {
  const { rating, userRatingCount: count, reviews, googleMapsLinks } = record(payload);
  if (!stars(rating) || typeof count !== "number" || !Number.isSafeInteger(count) || count < 1) return null;
  const links = record(googleMapsLinks);
  const cards: GoogleReview[] = [];
  for (const item of Array.isArray(reviews) ? reviews.slice(0, 5) : []) {
    const review = record(item);
    const author = record(review.authorAttribution);
    const name = string(author.displayName);
    const text = string(record(review.originalText).text) || string(record(review.text).text);
    const url = googleUrl(review.googleMapsUri);
    // Only show written reviews with attribution and a direct link to the source.
    if (!name || !text || !url || !stars(review.rating)) continue;
    cards.push({
      name,
      authorUrl: googleUrl(author.uri),
      photo: googleUrl(author.photoUri, true),
      rating: review.rating,
      text,
      time: string(review.relativePublishTimeDescription),
      url,
    });
  }
  return {
    rating,
    count,
    reviews: cards,
    readUrl: googleUrl(links.reviewsUri),
    writeUrl: googleUrl(links.writeAReviewUri),
  };
}

const fields = [
  "rating", "userRatingCount", "googleMapsLinks.reviewsUri", "googleMapsLinks.writeAReviewUri",
  "reviews.authorAttribution", "reviews.rating", "reviews.originalText", "reviews.text",
  "reviews.relativePublishTimeDescription", "reviews.googleMapsUri",
].join(",");

export async function loadGoogleReviews(placeId: string, key: string | undefined, request = fetch) {
  if (!key?.trim() || !placeId) return null;
  try {
    const response = await request(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=en`, {
      headers: { "X-Goog-Api-Key": key.trim(), "X-Goog-FieldMask": fields },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(4500),
    });
    return response.ok ? normalizeGoogleReviews(await response.json()) : null;
  } catch {
    // Never expose upstream error bodies, key details or request metadata.
    return null;
  }
}
