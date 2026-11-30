"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

export type DealSlide = { id: string; image: string; name: string };

/**
 * The homepage deals: every live deal's picture, big, on ONE full-width line that
 * swipes — about 3 at a time on a computer, 2 on a tablet, and 1 on a phone with
 * the next one peeking in from the edge.
 *
 * History: first it was one big featured picture with a row of small previews
 * under it, and customers didn't realise the small row was more deals. Then one
 * big picture at a time, which hid the other deals. This shows several, big, at
 * once — you can see what's next without tapping anything.
 *
 * A native scroll-snap row (no carousel library): swiping, trackpads and keyboard
 * scrolling all just work. The ‹ › arrows page by one screenful; the counter says
 * which deals are showing ("4–6 of 60"). Nothing auto-advances.
 *
 * Pictures are lazy (next/image's default), so only the deals scrolled near load.
 */
type View = { first: number; last: number; atStart: boolean; atEnd: boolean };

export default function DealSlider({ slides }: { slides: DealSlide[] }) {
  const track = useRef<HTMLDivElement>(null);
  const count = slides.length;
  const [view, setView] = useState<View>({ first: 1, last: 1, atStart: true, atEnd: count <= 1 });

  /** Distance from one card's left edge to the next (card width + gap). */
  const stepOf = (el: HTMLDivElement) => {
    const cards = el.children;
    if (cards.length < 2) return el.clientWidth;
    return (cards[1] as HTMLElement).offsetLeft - (cards[0] as HTMLElement).offsetLeft;
  };

  // Work out which cards are on screen from the scroll position and widths.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const step = stepOf(el);
        if (step <= 0) return;
        const gap = step - (el.children[0] as HTMLElement).offsetWidth;
        const perView = Math.max(1, Math.round((el.clientWidth + gap) / step));
        const max = el.scrollWidth - el.clientWidth;
        const atEnd = el.scrollLeft >= max - 2;
        // At the very end the last card may not sit on a step boundary.
        const first = atEnd ? Math.max(1, count - perView + 1) : Math.round(el.scrollLeft / step) + 1;
        setView({
          first,
          last: Math.min(first + perView - 1, count),
          atStart: el.scrollLeft <= 2,
          atEnd,
        });
      });
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      el.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(frame);
    };
  }, [count]);

  /** Page by however many whole cards fit on screen. */
  const go = (dir: number) => {
    const el = track.current;
    if (!el) return;
    const step = stepOf(el);
    const gap = step - (el.children[0] as HTMLElement).offsetWidth;
    const perView = Math.max(1, Math.round((el.clientWidth + gap) / step));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * perView * step, behavior: reduce ? "auto" : "smooth" });
  };

  const range = view.last > view.first ? `${view.first}–${view.last}` : `${view.first}`;

  return (
    <div className="dealslider" role="region" aria-roledescription="carousel" aria-label="This week's deals">
      <div className="dealslider-frame">
        <div className="dealslider-track" ref={track}>
          {slides.map((d, i) => (
            <a
              key={d.id}
              className="dealslide"
              href={`/menu#view=products&coupon=${d.id}`}
              aria-label={`Deal ${i + 1} of ${count}: ${d.name}. Shop it`}
            >
              <Image
                src={d.image}
                alt={d.name}
                fill
                sizes="(max-width: 700px) 86vw, (max-width: 1100px) 46vw, 400px"
              />
            </a>
          ))}
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              className="dealslider-arrow prev"
              onClick={() => go(-1)}
              disabled={view.atStart}
              aria-label="Previous deals"
            >
              ‹
            </button>
            <button
              type="button"
              className="dealslider-arrow next"
              onClick={() => go(1)}
              disabled={view.atEnd}
              aria-label="More deals"
            >
              ›
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="dealslider-count" aria-live="polite">
          {range} of {count} deals
          <span className="dealslider-hint" aria-hidden="true">
            {" "}
            · swipe for more
          </span>
        </div>
      )}
    </div>
  );
}
