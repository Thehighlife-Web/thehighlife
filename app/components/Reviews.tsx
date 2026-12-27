import Script from "next/script";
import { elfsightReviewsId } from "@/data/site";

// Elfsight fills the empty container once it approaches the viewport.
export default function Reviews() {
  if (!elfsightReviewsId) return null;

  return (
    <section className="reviews" id="reviews">
      <div className="wrap">
        <h2>Google reviews</h2>
        <div className="reviews-widget">
          <div className={`elfsight-app-${elfsightReviewsId}`} data-elfsight-app-lazy />
        </div>
      </div>
      <Script src="https://elfsightcdn.com/platform.js" strategy="lazyOnload" />
    </section>
  );
}
