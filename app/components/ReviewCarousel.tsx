"use client";

import { useEffect, useRef, useState } from "react";
import { reviewLinks } from "@/data/site";
import type { GoogleReview, GoogleReviews } from "@/lib/google-reviews";
import { useOrderChoice } from "./OrderTypeGate";
import css from "./Reviews.module.css";

const external = { target: "_blank", rel: "noopener noreferrer" };
const starPath = "M12 2 15 8.6 22 9.3 16.8 14.2 18.3 21.4 12 17.8 5.7 21.4 7.2 14.2 2 9.3 9 8.6Z";

function Arrow() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 19 19 5M6 5h13v13" />
  </svg>;
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className={css.stars} role="img" aria-label={`${rating} out of 5 stars`}>
      {[0, 1, 2, 3, 4].map(i => (
        <svg key={i} viewBox="0 0 24 24" aria-hidden="true" strokeLinejoin="round" strokeWidth="1.6">
          <path d={starPath} />
          <path d={starPath}
            style={{ clipPath: `inset(0 ${100 - Math.min(1, Math.max(0, rating - i)) * 100}% 0 0)` }} />
        </svg>
      ))}
    </span>
  );
}

function ReviewCard({ review, example }: { review: GoogleReview; example: boolean }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const body = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = body.current;
    if (!el || open) return;
    const observer = new ResizeObserver(() => setLong(el.scrollHeight > el.clientHeight + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, [open]);

  const initials = review.name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("");
  const identity = <>
    <span className={css.avatar} aria-hidden="true">
      {initials}
      {/* Review photos come straight from Google, without the image optimizer cache. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {review.photo && <img src={review.photo} alt="" referrerPolicy="no-referrer" loading="lazy"
        width="44" height="44" onError={e => { e.currentTarget.hidden = true; }} />}
    </span>
    <span className={css.name}>
      <strong dir="auto">{review.name}</strong>
      <span>{example ? "Sample review" : review.time}</span>
    </span>
  </>;

  return (
    <article className={css.card}>
      <div className={css.byline}>
        {review.authorUrl
          ? <a className={css.author} href={review.authorUrl} {...external}>{identity}</a>
          : <div className={css.author}>{identity}</div>}
        <span aria-hidden="true" className={css.quote}>“</span>
      </div>
      <Stars rating={review.rating} />
      <p className={open ? css.full : css.excerpt} dir="auto" ref={body} tabIndex={open ? 0 : undefined}>{review.text}</p>
      <div className={css.cardActions}>
        {(open || long) && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Read more"}
        </button>}
        {review.url && <a href={review.url} {...external} aria-label={`Read ${review.name}’s review on Google Maps`}>
          Google Maps <Arrow />
        </a>}
      </div>
    </article>
  );
}

function Cards({ reviews, example }: { reviews: GoogleReview[]; example: boolean }) {
  const rail = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState({ first: 1, last: 1 });
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const measure = () => {
      const bounds = el.getBoundingClientRect();
      const centers = Array.from(el.children, node => {
        const box = node.getBoundingClientRect();
        return box.left + box.width / 2;
      });
      const first = centers.filter(x => x < bounds.left).length + 1;
      const last = centers.filter(x => x <= bounds.right).length;
      setRange(prev => prev.first === first && prev.last === last ? prev : { first, last });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    el.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [reviews]);

  function move(direction: number) {
    const el = rail.current;
    if (!el || el.children.length < 2) return;
    const step = el.children[1].getBoundingClientRect().left - el.children[0].getBoundingClientRect().left;
    el.scrollBy({ left: direction * step, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  return (
    <div className={css.deck}>
      <div ref={rail} id="hl-review-cards" role="group" aria-label="Customer reviews" tabIndex={0}
        className={css.track} style={{ "--total": reviews.length } as React.CSSProperties}
        onKeyDown={e => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            move(e.key === "ArrowLeft" ? -1 : 1);
          }
        }}>
        {reviews.map(review => <ReviewCard key={review.url || review.name} review={review} example={example} />)}
      </div>
      <div className={css.tools}>
        <span className={css.note}>
          {example ? "Preview only · Sample ratings and reviews" :
            <><span className={css.credit} translate="no">Google Maps</span> · Written reviews sorted by relevance</>}
        </span>
        {(range.first > 1 || range.last < reviews.length) && (
          <div className={css.controls}>
            <span aria-live="polite" aria-atomic="true">
              {range.first === range.last ? range.first : `${range.first}–${range.last}`} of {reviews.length}
            </span>
            {[-1, 1].map(d => (
              <button type="button" key={d} className="hl-rail-btn" aria-controls="hl-review-cards"
                aria-label={d === -1 ? "Previous review" : "Next review"}
                disabled={d === -1 ? range.first === 1 : range.last === reviews.length}
                onClick={() => move(d)}>
                <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
                  <path d={d === -1 ? "m15 5-7 7 7 7" : "m9 5 7 7-7 7"} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReviewCarousel({ connected, example }: { connected: boolean; example: GoogleReviews | null }) {
  const section = useRef<HTMLElement>(null);
  const [data, setData] = useState<GoogleReviews | null>(example);
  const hasPicker = (useOrderChoice()?.options.length ?? 0) > 1;

  // A new tab locks scrolling until the entrance and first shopping choice
  // finish. Restore only an explicit #reviews destination, once, after unlock.
  useEffect(() => {
    const root = document.documentElement;
    if (location.hash !== "#reviews" || root.dataset.age === "ok") return;
    const pending = "data-hl-shoptype-pending";
    let frame = 0;
    const observer = new MutationObserver(changes => {
      if (root.dataset.age !== "ok") return;
      if (hasPicker && (!changes.some(c => c.attributeName === pending) || root.hasAttribute(pending))) return;
      observer.disconnect();
      frame = requestAnimationFrame(() => {
        if (location.hash === "#reviews") section.current?.scrollIntoView({ behavior: "instant" });
      });
    });
    observer.observe(root, { attributes: true, attributeFilter: ["data-age", pending] });
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [hasPicker]);

  useEffect(() => {
    const el = section.current;
    if (!connected || !el) return;
    // Only visitors reaching this section need a billable request. Direct links
    // are rendered on the server and stay usable if Google is unavailable.
    const controller = new AbortController();
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      fetch("/api/google-reviews", { signal: controller.signal, cache: "no-store" })
        .then(res => res.ok ? res.json() : null)
        .then(value => { if (!controller.signal.aborted && value) setData(value); })
        .catch(() => { /* Leave the direct links in place. */ });
    });
    observer.observe(el);
    return () => { observer.disconnect(); controller.abort(); };
  }, [connected]);

  const cards = data?.reviews.length ? data.reviews : null;
  return (
    <section ref={section} id="reviews" className={`reviews ${css.reviews}`} aria-labelledby="hl-review-title">
      <div className="wrap" data-nosnippet={example ? "" : undefined}>
        <div className={`hl-heading ${css.heading}`}>
          <h2 id="hl-review-title">Google reviews</h2>
          <a className="hl-more" href={data?.readUrl || reviewLinks.read} {...external}>Read all reviews <Arrow /></a>
        </div>
        <div className={cards ? css.grid : css.compact}>
          <div className={css.sky}>
            {data ? (
              <div className={css.rating}>
                <strong>{data.rating.toFixed(1)}</strong>
                <div>
                  <Stars rating={data.rating} />
                  <span>{data.count.toLocaleString("en-US")} {example ? "sample ratings" : data.count === 1 ? "review" : "reviews"}</span>
                </div>
              </div>
            ) : <strong className={css.prompt}>How was your visit?</strong>}
            {data && !cards && <span className={css.credit} translate="no">Google Maps</span>}
            <a href={data?.writeUrl || reviewLinks.write} {...external} className="hl-pill">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m15 5 4 4M4 20l4.8-1L21 6.8a1.5 1.5 0 0 0 0-2.1L19.3 3a1.5 1.5 0 0 0-2.1 0L5 15.2Z" />
              </svg>
              Leave a review
            </a>
          </div>
          {cards && <Cards reviews={cards} example={Boolean(example)} />}
        </div>
      </div>
    </section>
  );
}
