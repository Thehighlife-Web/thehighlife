import assert from "node:assert/strict";
import test from "node:test";
import { loadGoogleReviews, normalizeGoogleReviews } from "../lib/google-reviews.ts";

const maps = "https://www.google.com/maps/";
const author = { displayName: "Test", uri: maps + "contrib/1", photoUri: "https://lh3.googleusercontent.com/avatar" };
const row = {
  authorAttribution: author,
  rating: 2,
  text: { text: "Translation" },
  originalText: { text: "Original" },
  relativePublishTimeDescription: "a week ago",
  googleMapsUri: maps + "reviews/1",
};
const place = {
  rating: 4.1,
  userRatingCount: 42,
  googleMapsLinks: { reviewsUri: maps + "place/read", writeAReviewUri: maps + "place/write" },
};

test("preserves relevance, original text, attribution and aggregate scores independently of the cards", () => {
  const next = { ...row, rating: 5, originalText: undefined, googleMapsUri: maps + "reviews/2" };
  const result = normalizeGoogleReviews({ ...place, reviews: [row, next] });
  assert.deepEqual(result.reviews[0], {
    name: author.displayName, authorUrl: author.uri, photo: author.photoUri,
    rating: 2, text: "Original", time: row.relativePublishTimeDescription, url: row.googleMapsUri,
  });
  assert.equal(result.reviews[1].text, "Translation");
  assert.equal(result.rating, 4.1);
  assert.equal(result.count, 42);
  assert.equal(result.readUrl, place.googleMapsLinks.reviewsUri);
  assert.equal(result.writeUrl, place.googleMapsLinks.writeAReviewUri);
});

test("rejects invalid summaries, uncredited cards, unsafe links and non-Google images", () => {
  for (const invalid of [null, {}, { ...place, rating: 7 }, { ...place, userRatingCount: "42" }]) {
    assert.equal(normalizeGoogleReviews(invalid), null);
  }
  const result = normalizeGoogleReviews({
    ...place,
    googleMapsLinks: { reviewsUri: "https://www.google.com.evil.test/maps/", writeAReviewUri: "javascript:void(0)" },
    reviews: [
      null, { ...row, authorAttribution: null }, { ...row, googleMapsUri: "https://maps.google.com@evil.test/" },
      { ...row, text: {}, originalText: {} },
      { ...row, authorAttribution: { ...author, photoUri: "https://evil.test/", uri: "http://maps.google.com/" } },
    ],
  });
  assert.equal(result.reviews.length, 1);
  assert.equal(result.reviews[0].authorUrl, "");
  assert.equal(result.reviews[0].photo, "");
  assert.equal(result.readUrl, "");
  assert.equal(result.writeUrl, "");
  assert.deepEqual(normalizeGoogleReviews(place).reviews, []);
});

test("uses one restricted, uncached request with no key in the URL", async () => {
  const calls = [];
  const result = await loadGoogleReviews("place", "fixture", async (url, init) => {
    calls.push({ url, init });
    return Response.json(place);
  });
  assert.equal(calls.length, 1);
  const [{ url, init }] = calls;
  assert.equal(url, "https://places.googleapis.com/v1/places/place?languageCode=en");
  assert.equal(init.headers["X-Goog-Api-Key"], "fixture");
  assert.ok(init.headers["X-Goog-FieldMask"].includes("reviews.googleMapsUri"));
  assert.ok(!init.headers["X-Goog-FieldMask"].includes("*"));
  assert.equal(init.cache, "no-store");
  assert.equal(init.redirect, "error");
  assert.ok(init.signal instanceof AbortSignal);
  assert.equal(result.count, place.userRatingCount);
});

test("missing key skips Google and outages, invalid JSON or quota errors never leak upstream details", async () => {
  let attempts = 0;
  const offline = async () => { attempts++; throw new Error("upstream details"); };
  assert.equal(await loadGoogleReviews("place", undefined, offline), null);
  assert.equal(attempts, 0);
  assert.equal(await loadGoogleReviews("place", "fixture", offline), null);
  assert.equal(attempts, 1);
  assert.equal(await loadGoogleReviews("place", "fixture", async () => new Response("<html>")), null);
  assert.equal(await loadGoogleReviews("place", "fixture", async () => Response.json(place, { status: 429 })), null);
});
