"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

export type DealSlide = { id: string; image: string; name: string };

/**
 * The homepage deals, one full-size picture at a time on a single line.
 *
 * Replaces "one big featured picture + a row of small previews under it":
 * customers browsed the big one and didn't realise the small row underneath was
 * more deals. Now every deal is the same big size and you move along the line —
 * swipe on a phone or tablet, the ‹ › arrows with a mouse. The "3 / 31" counter
 * says how many there are.
 *
 * It's a native scroll-snap row (no carousel library): swiping, trackpads and
 * keyboard scrolling all just work, and the arrows only call scrollBy. Nothing
 * auto-advances.
 *
 * Pictures are lazy (next/image's default), so only the ones scrolled near load —
 * a full row of 30-odd big pictures costs nothing until someone browses it.
 */
export default function DealSlider({ slides }: { slides: DealSlide[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  // Which slide is showing: whichever one the scroll position is nearest.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const width = el.clientWidth;
        if (width > 0) setIndex(Math.round(el.scrollLeft / width));
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const go = (step: number) => {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: step * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
  };

  const count = slides.length;
  const atStart = index <= 0;
  const atEnd = index >= count - 1;

  return (
    <div className="dealslider" role="region" aria-roledescription="carousel" aria-label="This week's deals">
      <div className="dealslider-track" ref={track}>
        {slides.map((d, i) => (
          <a
            key={d.id}
            className="dealslide"
            href={`/menu#view=products&coupon=${d.id}`}
            aria-label={`Deal ${i + 1} of ${count}: ${d.name}. Shop it`}
          >
            <Image src={d.image} alt={d.name} fill sizes="(max-width: 960px) 92vw, 600px" />
          </a>
        ))}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            className="dealslider-arrow prev"
            onClick={() => go(-1)}
            disabled={atStart}
            aria-label="Previous deal"
          >
            ‹
          </button>
          <button
            type="button"
            className="dealslider-arrow next"
            onClick={() => go(1)}
            disabled={atEnd}
            aria-label="Next deal"
          >
            ›
          </button>
          <div className="dealslider-count" aria-live="polite">
            {Math.min(index + 1, count)} / {count}
          </div>
        </>
      )}
    </div>
  );
}
