"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

/**
 * A string of Christmas lights around the Deals page's "Holiday Bundle Deals"
 * (components/BundleDeals.tsx; in season per lib/holiday.ts).
 *
 * One SVG over the section, sized to it: a wire along a rounded rectangle just
 * inside the panel's edge, sagging a little between bulbs, with a bulb every
 * ~80px (56px on phones) in warm white, red, amber and green. It's measured
 * with a ResizeObserver, so it fits any width and any number of tiles, and it
 * never takes clicks (pointer-events: none in globals.css).
 *
 * The twinkle is CSS (opacity only, staggered per bulb) and stops for anyone
 * whose device asks for reduced motion (globals.css, hl-twinkle).
 */
const COLORS = ["#fff1c9", "#ff4747", "#ffb23e", "#3be87f"];
/** The wire's distance in from the panel's edge, and its corner radius. */
const INSET = 10;
const RADIUS = 24;

type Pt = { x: number; y: number; nx: number; ny: number };
type Bulb = Pt & { color: number; tilt: number; delay: number; dur: number };

/** A walk around the rounded rectangle: the point and outward normal at distance s. */
function perimeter(w: number, h: number) {
  const x0 = INSET, y0 = INSET, x1 = w - INSET, y1 = h - INSET;
  const r = Math.max(0, Math.min(RADIUS, (x1 - x0) / 2, (y1 - y0) / 2));
  const sw = x1 - x0 - 2 * r, sh = y1 - y0 - 2 * r, arc = (Math.PI * r) / 2;
  type Seg = { len: number; at: (t: number) => Pt };
  const line = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number): Seg => ({
    len: Math.hypot(bx - ax, by - ay),
    at: (t) => ({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t, nx, ny }),
  });
  const corner = (cx: number, cy: number, from: number): Seg => ({
    len: arc,
    at: (t) => {
      const a = from + (Math.PI / 2) * t;
      return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) };
    },
  });
  const segs: Seg[] = [
    line(x0 + r, y0, x1 - r, y0, 0, -1),
    corner(x1 - r, y0 + r, -Math.PI / 2),
    line(x1, y0 + r, x1, y1 - r, 1, 0),
    corner(x1 - r, y1 - r, 0),
    line(x1 - r, y1, x0 + r, y1, 0, 1),
    corner(x0 + r, y1 - r, Math.PI / 2),
    line(x0, y1 - r, x0, y0 + r, -1, 0),
    corner(x0 + r, y0 + r, Math.PI),
  ];
  const total = 2 * sw + 2 * sh + 4 * arc;
  const at = (s: number): Pt => {
    let d = ((s % total) + total) % total;
    for (const seg of segs) {
      if (d <= seg.len || seg === segs[segs.length - 1]) return seg.at(seg.len ? Math.min(1, d / seg.len) : 0);
      d -= seg.len;
    }
    return segs[0].at(0);
  };
  return { total, at };
}

const f = (n: number) => Math.round(n * 10) / 10;

function layout(w: number, h: number) {
  if (w < 120 || h < 80) return null;
  const { total, at } = perimeter(w, h);
  const n = Math.max(10, Math.round(total / (w < 600 ? 56 : 80)));
  const step = total / n;
  const bulbs: Bulb[] = [];
  let wire = "";
  // wire: from each bulb to the next, sagging in or out a few px (alternating),
  // traced in ~6px steps so it follows the rounded corners too
  const sub = Math.max(6, Math.round(step / 6));
  for (let i = 0; i < n; i++) {
    const p = at((i + 0.5) * step);
    bulbs.push({
      ...p,
      color: i % COLORS.length,
      // a little wobble, like a real strand; fixed per bulb so it never jumps
      tilt: ((i * 37) % 25) - 12,
      delay: -((i * 0.73) % 3.2),
      dur: 2.4 + ((i * 0.29) % 1),
    });
    const sag = i % 2 ? 3.5 : -2.5;
    for (let k = i === 0 ? 0 : 1; k <= sub; k++) {
      const t = k / sub;
      const q = at((i + 0.5 + t) * step);
      const off = sag * Math.sin(Math.PI * t);
      wire += `${wire ? "L" : "M"}${f(q.x + q.nx * off)} ${f(q.y + q.ny * off)}`;
    }
  }
  return { bulbs, wire: wire + "Z" };
}

export default function HolidayLights() {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      setSize((s) => (s && s.w === w && s.h === h ? s : { w, h }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const lights = useMemo(() => (size ? layout(size.w, size.h) : null), [size]);

  return (
    <svg ref={ref} className="hl-lights" aria-hidden="true" focusable="false">
      <defs>
        {COLORS.map((c, k) => (
          <radialGradient key={c} id={`${uid}-glow-${k}`}>
            <stop offset="0" stopColor={c} stopOpacity="0.8" />
            <stop offset="0.35" stopColor={c} stopOpacity="0.32" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      {lights && (
        <>
          <path className="hl-wire" d={lights.wire} />
          {lights.bulbs.map((b, i) => {
            const angle = (Math.atan2(b.ny, b.nx) * 180) / Math.PI + b.tilt;
            return (
              <g key={i} transform={`translate(${f(b.x)} ${f(b.y)}) rotate(${f(angle)})`}>
                <rect className="hl-socket" x="-1" y="-2.4" width="5" height="4.8" rx="1.2" />
                <g className="hl-bulb" style={{ animationDelay: `${f(b.delay)}s`, animationDuration: `${f(b.dur)}s` }}>
                  <circle cx="9" cy="0" r="14" fill={`url(#${uid}-glow-${b.color})`} />
                  <ellipse cx="9" cy="0" rx="5.4" ry="3.5" fill={COLORS[b.color]} />
                  <ellipse cx="8" cy="-1.2" rx="1.8" ry="1" fill="#fff" opacity="0.6" />
                </g>
              </g>
            );
          })}
        </>
      )}
    </svg>
  );
}
