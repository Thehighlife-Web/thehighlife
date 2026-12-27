"use client";

import { useState } from "react";

// The clip has baked-in captions. Show the full frame and keep its 5 MB
// download off the critical path until the visitor asks to watch it.
export default function StoreTour() {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="hl-tour">
      {playing ? (
        <video
          aria-label="A silent tour of The High Life Dispensary"
          src="/video/store-tour-1280.mp4"
          poster="/images/store-tour-poster.webp"
          autoPlay
          muted
          playsInline
          controls
        />
      ) : (
        <button className="hl-pill hl-white" type="button" onClick={() => setPlaying(true)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M5 3v18l15-9Z" />
          </svg>
          Watch store tour
        </button>
      )}
    </div>
  );
}
