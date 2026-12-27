import { Fragment } from "react";
import DealSlider from "./DealSlider";
import { getShopDeals, listOtherDeals, pickFeaturedDeal } from "@/lib/deals";
import { activeEventStrip } from "@/lib/promo";

// Preserve the existing scroll speed when the scheduled event copy changes.
const SECONDS_PER_CHAR = 24 / 68;
const marqueeSeconds = (lines: string[]) =>
  Math.max(24, Math.round(lines.join("").length * SECONDS_PER_CHAR));

export function Marquee() {
  // Reserve the moving strip for scheduled events.
  const event = activeEventStrip();
  if (!event) return null;
  const lines = event.lines;

  const unit = (
    <span>
      {/* Fragment, not a wrapper element: the strip is a flex row whose spacing
          comes from `gap` between the text and the ✦ separators, so each line has
          to stay a bare text node beside its own ✦, exactly as before. */}
      {lines.map((line) => (
        <Fragment key={line}>
          {line} <em className="sep">✦</em>
        </Fragment>
      ))}
    </span>
  );

  return (
    // aria-hidden because the track is printed TWICE for the seamless loop, so a
    // screen reader would read the whole strip through twice. Nothing here is
    // only here: the event details are also in the pop-up's description, and the
    // deals are in the band below.
    <div className="marquee" aria-hidden="true">
      {/* duplicated so the loop is seamless */}
      <div className="mtrack" style={{ animationDuration: `${marqueeSeconds(lines)}s` }}>
        {unit}
        {unit}
      </div>
    </div>
  );
}

const nameOf = (d: { name?: string; message?: string }) => d.name || d.message || "this deal";

// Keep the pinned deal first and use only current artwork returned by Proteus.
export async function DealsBand() {
  const deals = await getShopDeals();
  const featured = pickFeaturedDeal(deals);
  const others = listOtherDeals(deals, featured);

  const slides = (featured ? [featured, ...others] : others)
    .filter((d) => d.image)
    .map((d) => ({ id: String(d.id), image: d.image as string, name: nameOf(d) }));

  return (
    <section className="deals-band" id="deals">
      <div className="wrap">
        <div className="hl-heading">
          <h2>This week&rsquo;s deals</h2>
          <a className="hl-more" href="/deals">View all deals</a>
        </div>

        {slides.length > 0 ? <DealSlider slides={slides} /> : (
          <p>Check the deals page for current offers and availability.</p>
        )}
      </div>
    </section>
  );
}
