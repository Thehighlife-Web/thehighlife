import { getGoogleReviews } from "@/lib/googleReviews";

/**
 * Homepage: "Reviews from those who escaped to The High Life" — the store's live
 * Google rating and its 4–5 star Google reviews (lib/googleReviews.ts).
 *
 * Shown exactly as Google returns them: text unedited, author linked to their
 * Google profile, a "Google Maps" credit. Long reviews are clamped with a link to
 * the full review on Google. Renders nothing without an API key or reviews.
 */

function Stars({ value, size }: { value: number; size?: "lg" }) {
  const full = Math.max(0, Math.min(5, Math.round(value)));
  return (
    <span className={`rv-stars${size ? ` rv-stars--${size}` : ""}`} aria-label={`${value} out of 5 stars`}>
      {"★".repeat(full)}
      <span className="rv-stars-off">{"★".repeat(5 - full)}</span>
    </span>
  );
}

export default async function Reviews() {
  const data = await getGoogleReviews();
  if (!data) return null;

  return (
    <section className="reviews" id="reviews">
      <div className="wrap">
        <div className="reviews-head">
          <div>
            <div className="eyebrow reveal">Straight from Google</div>
            <h2 className="reveal">
              Reviews from those who
              <br />
              escaped to The High Life
            </h2>
          </div>
          <div className="reviews-summary reveal">
            <div className="reviews-score">
              <span className="reviews-rating">{data.rating.toFixed(1)}</span>
              <div>
                <Stars value={data.rating} size="lg" />
                <div className="reviews-count">
                  from {data.count.toLocaleString("en-US")} Google review{data.count === 1 ? "" : "s"}
                </div>
              </div>
            </div>
            <div className="reviews-actions">
              {data.mapsUri && (
                <a className="btn ghost" href={data.mapsUri} target="_blank" rel="noopener noreferrer">
                  See all on Google
                </a>
              )}
              {data.writeReviewUri && (
                <a className="btn primary" href={data.writeReviewUri} target="_blank" rel="noopener noreferrer">
                  Leave a review
                </a>
              )}
            </div>
          </div>
        </div>

        <ul className="reviews-row reveal" aria-label="Google reviews">
          {data.reviews.map((r, i) => (
            <li className="rv-card" key={`${r.author}-${i}`}>
              <Stars value={r.rating} />
              <p className="rv-text">{r.text}</p>
              {r.uri && (
                <a className="rv-more" href={r.uri} target="_blank" rel="noopener noreferrer">
                  Read on Google →
                </a>
              )}
              <div className="rv-author">
                {r.photoUri ? (
                  // Plain <img>: Google's own avatar URL, shown as Google serves it.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="rv-avatar" src={r.photoUri} alt="" width={40} height={40} loading="lazy" referrerPolicy="no-referrer" />
                ) : (
                  <span className="rv-avatar rv-avatar--letter" aria-hidden="true">
                    {r.author.charAt(0)}
                  </span>
                )}
                <div>
                  {r.authorUri ? (
                    <a className="rv-name" href={r.authorUri} target="_blank" rel="noopener noreferrer">
                      {r.author}
                    </a>
                  ) : (
                    <span className="rv-name">{r.author}</span>
                  )}
                  {r.when && <div className="rv-when">{r.when}</div>}
                </div>
              </div>
            </li>
          ))}
        </ul>

        <p className="reviews-credit">
          Reviews from{" "}
          <a href={data.mapsUri} target="_blank" rel="noopener noreferrer">
            Google Maps
          </a>
        </p>
      </div>
    </section>
  );
}
