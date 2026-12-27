"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { categories, categoryMenuHref } from "@/data/site";

export default function Categories() {
  const rail = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [start, setStart] = useState(true);
  const [end, setEnd] = useState(false);

  useEffect(() => {
    const row = rail.current;
    if (!row || expanded) return;
    const measure = () => {
      setStart(row.scrollLeft < 2);
      setEnd(row.scrollLeft + row.clientWidth >= row.scrollWidth - 2);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(row);
    row.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      ro.disconnect();
      row.removeEventListener("scroll", measure);
    };
  }, [expanded]);

  function move(direction: number) {
    const row = rail.current;
    if (!row) return;
    row.scrollBy({
      left: direction * row.clientWidth,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <section className="hl-categories" id="shop" aria-labelledby="hl-cat-title">
      <div className="hl-heading">
        <h2 id="hl-cat-title">Shop by category</h2>
        <div className="hl-rail-actions">
          <button type="button" className="hl-more" aria-controls="hl-tiles"
            aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? "Show less" : "View all"}
          </button>
          {!expanded && <>
            <button type="button" className="hl-rail-btn" aria-label="Previous categories"
              disabled={start} onClick={() => move(-1)}>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m15 5-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button type="button" className="hl-rail-btn" aria-label="More categories"
              disabled={end} onClick={() => move(1)}>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </>}
        </div>
      </div>
      <div ref={rail} id="hl-tiles" className={expanded ? "hl-tiles is-expanded" : "hl-tiles"}>
        {categories.map((c, i) => (
          <a className="hl-category" key={c.slug} href={categoryMenuHref(c.slug)} title={c.desc}>
            {c.image && <Image src={c.image} alt="" fill unoptimized loading={i < 6 ? "eager" : "lazy"} />}
            <strong>{c.name}</strong>
          </a>
        ))}
      </div>
    </section>
  );
}
