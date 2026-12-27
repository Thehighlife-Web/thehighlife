"use client";

import { useEffect, useState } from "react";
import { categories, categoryMenuHref } from "@/data/site";
import type { DealMap } from "@/lib/deal-map";

export default function CategoryGrid() {
  const [counts, setCounts] = useState<DealMap["counts"]>();

  useEffect(() => {
    const request = new AbortController();
    fetch("/api/deal-map", { signal: request.signal })
      .then(res => res.ok ? res.json() : null)
      .then(data => setCounts(data?.counts))
      .catch(() => { /* Keep the category links usable without badges. */ });
    return () => request.abort();
  }, []);

  return (
    <div className="catgrid">
      {categories.map(c => {
        const href = categoryMenuHref(c.slug);
        const id = new URLSearchParams(href.split("#")[1]).get("cat");
        const n = id ? counts?.[id] : undefined;
        return (
          <a
            className={`cat${c.image ? "" : " no-photo"}`}
            key={c.slug}
            href={href}
            style={c.image ? { backgroundImage: `url('${c.image}')` } : undefined}
          >
            <h2>{c.name}</h2>
            <p>{c.desc}</p>
            {n != null && n > 0 && <span className="cat-count">{n} in stock</span>}
          </a>
        );
      })}
    </div>
  );
}
