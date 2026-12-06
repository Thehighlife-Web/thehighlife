import Script from "next/script";
import { elfsightReviewsId } from "@/data/site";

/**
 * Homepage: "Reviews from those who escaped to The High Life", after Point
 * Rewards. The reviews themselves are an Elfsight Google Reviews widget: our
 * heading, their widget. What it shows (theme, layout, which stars, hidden
 * reviews) is set in the Elfsight dashboard, not here.
 *
 * The widget's <div> is rendered EMPTY on purpose: Elfsight fills it after load,
 * and React never touches its children, so the two can't fight. platform.js is
 * loaded when the browser is idle (lazyOnload) and the widget itself waits until
 * it's near the screen (data-elfsight-app-lazy), so it costs nothing up top.
 *
 * Set elfsightReviewsId to "" in data/site.ts to hide the section.
 */
export default function Reviews() {
  if (!elfsightReviewsId) return null;

  return (
    <section className="reviews" id="reviews">
      <div className="wrap">
        <div className="eyebrow reveal">Straight from Google</div>
        <h2 className="reveal">
          Reviews from those who
          <br />
          escaped to The High Life
        </h2>
        <div className="reviews-widget">
          <div className={`elfsight-app-${elfsightReviewsId}`} data-elfsight-app-lazy />
        </div>
      </div>
      <Script src="https://elfsightcdn.com/platform.js" strategy="lazyOnload" />
    </section>
  );
}
