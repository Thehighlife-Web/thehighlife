"use client";

import { useEffect, useRef, useState } from "react";
import type { Arrival } from "@/lib/arrivals";
import { useAgeConfirmed } from "./StorePromotion";
import css from "./NewArrivals.module.css";

const pad = (index: number) => String(index).padStart(2, "0");
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const delay = 7000;
const refresh = 15 * 60 * 1000;

export default function NewArrivals({ menu = "/menu" }: { menu?: string }) {
  const verified = useAgeConfirmed();
  const [items, setItems] = useState<Arrival[]>([]);

  useEffect(() => {
    if (!verified) return;
    const controller = new AbortController();
    let last = 0;
    async function update() {
      if (document.hidden || Date.now() - last < refresh) return;
      last = Date.now();
      try {
        const result = await fetch("/api/new-arrivals", {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
        });
        const data = result.ok && await result.json();
        if (!controller.signal.aborted) setItems(Array.isArray(data?.items) ? data.items : []);
      } catch {
        if (!controller.signal.aborted) setItems([]);
      }
    }
    update();
    const timer = window.setInterval(update, refresh);
    document.addEventListener("visibilitychange", update);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [verified]);

  if (!verified || !items.length) return null;
  return <Slideshow items={items} menu={menu} discard={id => setItems(old => old.filter(p => p.id !== id))} />;
}

function Slideshow({ items, menu, discard }: { items: Arrival[]; menu: string; discard: (id: number) => void }) {
  const host = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [visible, setVisible] = useState(false);
  const [hovering, setHovering] = useState(false);
  const total = items.length;
  const position = index % total;
  const product = items[position];

  useEffect(() => {
    // This section mounts after the age gate, after the browser's initial anchor jump.
    if (window.location.hash === "#new-arrivals") {
      host.current?.scrollIntoView({ block: "start", behavior: "instant" });
    }
    let inView = false;
    const changed = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= .35;
      changed();
    }, { threshold: [.35] });
    observer.observe(host.current!);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reduce = () => { if (motion.matches) setPaused(true); };
    motion.addEventListener("change", reduce);
    document.addEventListener("visibilitychange", changed);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", changed);
      motion.removeEventListener("change", reduce);
    };
  }, []);

  useEffect(() => {
    if (!visible || paused || hovering || total < 2) return;
    const timer = window.setTimeout(() => setIndex((position + 1) % total), delay);
    return () => clearTimeout(timer);
  }, [visible, paused, hovering, total, position]);

  function move(step: number) {
    setPaused(true);
    setIndex((position + step + total) % total);
  }

  return (
    <section ref={host} id="new-arrivals" aria-roledescription="carousel" aria-label="New Arrivals"
      onKeyDown={event => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}>
      <div className="wrap">
        <div className={css.frame}>
          <div className={css.stage} data-even={position % 2 === 1}
            onPointerEnter={event => { if (event.pointerType === "mouse") setHovering(true); }}
            onPointerLeave={() => setHovering(false)}>
            <div className={css.slide}
              onFocus={() => setPaused(true)}
              onTouchStart={event => {
                const point = event.touches[0];
                swiped.current = false;
                touch.current = { x: point.clientX, y: point.clientY };
              }}
              onTouchEnd={event => {
                const start = touch.current;
                touch.current = null;
                if (!start || total < 2) return;
                const delta = event.changedTouches[0].clientX - start.x;
                if (Math.abs(delta) > 40 && Math.abs(delta) > Math.abs(event.changedTouches[0].clientY - start.y)) {
                  swiped.current = true;
                  move(delta < 0 ? 1 : -1);
                }
              }}
              onClickCapture={event => {
                if (swiped.current && event.detail > 0) event.preventDefault();
                swiped.current = false;
              }}>
              <h2 className={css.heading}>New <span>Arrivals</span></h2>
              <div className={css.copy} aria-live={paused ? "polite" : "off"} aria-atomic="true">
                <div key={product.id} className={css.description}>
                  <span className={css.brand}>{product.brand}</span>
                  <strong className={css.title}>{product.title}</strong>
                  <span className={css.details}>{product.details}</span>
                  <span className={css.pricing}>
                    <span>{money.format(product.price)}</span>
                    {product.was != null && <del aria-label={"Previously " + money.format(product.was)}>{money.format(product.was)}</del>}
                  </span>
                </div>
              </div>
              <a className={css.artwork} href={menu + "#view=products&brand=" + product.brandId}
                aria-label={"View all " + product.brand + " products"} draggable="false">
                <div key={product.id} className={css.pack}>
                  {/* The shop supplies its own 400px CDN renditions and variable artwork. */}
                  <div className={css.print}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={product.photo} alt="" width={400} height={400}
                      draggable="false" referrerPolicy="no-referrer" onError={() => discard(product.id)} />
                  </div>
                  <svg aria-hidden="true" viewBox="0 0 60 60" className={css.shine}>
                    <path d="M22 4Q25 25 42 28Q25 32 22 54Q19 32 2 28Q19 25 22 4Z"/>
                    <path fill="var(--hl-green)" d="M48 1Q49 11 58 13Q49 15 48 25Q46 15 38 13Q46 11 48 1Z"/>
                  </svg>
                </div>
              </a>
              <div className={css.actions}>
                <a className={css.product} href={menu + "#view=product&pid=" + product.id + "&cat=0"}
                  aria-label={"Shop Product, " + product.brand + " " + product.title}>
                  Shop Product
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
                </a>
                <a className={css.all} href={menu + "#view=products&whatsnew=1&sort=newest"}>
                  View All New
                </a>
              </div>
            </div>
            {total > 1 && (
              <div className={css.controls}>
                <button type="button" aria-label={paused ? "Play slideshow" : "Pause slideshow"} onClick={() => setPaused(!paused)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d={paused ? "M6 3 21 12 6 21Z" : "M5 4h5v16H5zM14 4h5v16h-5z"} /></svg>
                </button>
                <button type="button" aria-label="Previous arrival" onClick={() => move(-1)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>
                </button>
                <span>{pad(position + 1)} <span>/ {pad(total)}</span></span>
                <button type="button" aria-label="Next arrival" onClick={() => move(1)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
