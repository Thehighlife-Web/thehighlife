import type { GoogleReviews } from "@/lib/google-reviews";
import ReviewCarousel from "./ReviewCarousel";

// These design fixtures are only supplied by preview builds without a key.
// No query string, failed request or preference can enable them on the live site.
function exampleReviews(): GoogleReviews {
  const cards = [
    { name: "Taylor M.", rating: 5, text: "It was my first visit. The person at the counter took the time to walk me through the menu and answer all my questions." },
    { name: "Jordan R.", rating: 5, text: "I stopped by on my way home. There was plenty of parking and my pickup was ready when I walked in." },
    { name: "Sam L.", rating: 4, text: "A little busy on Saturday, but the line moved quickly. I appreciated how clearly everything was labeled." },
    { name: "Alex D.", rating: 5, text: "The team remembered me from my last visit. That little detail made my day." },
    { name: "Casey K.", rating: 5, text: "Easy to spot from Wellwood Avenue. I had a few questions about how to use my points. The staff checked my balance and explained how the rewards worked before I checked out. I appreciated that they took the time even with people waiting behind me." },
  ];
  return {
    rating: 4.6, count: 100, readUrl: "", writeUrl: "",
    reviews: cards.map(card => ({ ...card, authorUrl: "", photo: "", url: "", time: "" })),
  };
}

export default function Reviews() {
  const connected = Boolean(process.env.GOOGLE_PLACES_API_KEY?.trim());
  const preview = process.env.HL_DEPLOY_PREVIEW === "true" && !connected;
  return <ReviewCarousel connected={connected} example={preview ? exampleReviews() : null} />;
}
