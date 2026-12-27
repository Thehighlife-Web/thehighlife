import Image from "next/image";

/**
 * The homepage shows a summary. The loyalty page has the full program.
 * Under the points: MEMBER DISCOUNTS — 15% off for first responders, medical
 * staff, veterans, seniors and teachers. Proof is shown at the counter once and
 * the discount is saved to their account profile, so it applies every visit.
 * Linkable as /#member-discounts. The groups are GROUPS below.
 *
 * NY rules allow loyalty programs; no game-style mechanics here. Have compliance
 * read any change to the wording below before it goes live.
 */
const TIERS = [
  { points: 100, off: 5 },
  { points: 200, off: 10 },
  { points: 300, off: 15 },
];

/** Member discount: who gets it, each with a small line icon (24×24 paths). */
const MEMBER_OFF = "15% off";
const GROUPS = [
  {
    label: "Fire Department",
    icon: ["M12 2.5c.8 3.3 5 5.4 5 10a5 5 0 0 1-10 0c0-2.3 1-4 2.4-5.2.2 1.9 1 3.1 2.2 3.5-.6-2.6-.4-5.4.4-8.3Z"],
  },
  { label: "Medical Staff", icon: ["M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z"] },
  {
    label: "Law Enforcement",
    icon: [
      "M12 2.5 4.5 5.3v5.9c0 4.8 3.2 8.8 7.5 10.3 4.3-1.5 7.5-5.5 7.5-10.3V5.3Z",
      "m12 8.3 1.1 2.3 2.5.3-1.8 1.7.4 2.5-2.2-1.2-2.2 1.2.4-2.5-1.8-1.7 2.5-.3Z",
    ],
  },
  { label: "Veterans", icon: ["m12 2.8 2.8 5.8 6.4.8-4.7 4.4 1.2 6.3L12 17l-5.7 3.1 1.2-6.3-4.7-4.4 6.4-.8Z"] },
  {
    label: "Seniors",
    icon: ["M12 20.3s-7.8-4.6-7.8-10.4A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.8 2.7c0 5.8-7.8 10.4-7.8 10.4Z"],
  },
  {
    label: "Teachers",
    icon: ["M2.5 5.6C5 4.2 8.3 4.3 12 6.2c3.7-1.9 7-2 9.5-.6v13.2c-2.5-1.4-5.8-1.3-9.5.6-3.7-1.9-7-2-9.5-.6Z", "M12 6.2v13.2"],
  },
];

// Keep the full points table and every discount condition on /loyalty.
export default function Rewards({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <section className="hl-rewards" id="rewards">
        <div>
          <p className="hl-kicker">High Life Rewards</p>
          <h2>{TIERS[0].points} points. ${TIERS[0].off} off.</h2>
          <p>Earn 1 point for every $1 spent. Redeem in $5 increments.</p>
          <div className="hl-contact">
            <a href="/loyalty#rewards" className="hl-pill hl-white">How it works</a>
            <a href="/loyalty#member-discounts" id="member-discounts">{MEMBER_OFF} for eligible groups</a>
          </div>
        </div>
        <div className="hl-card-art" aria-hidden="true">
          <div className="hl-member-card">
            <Image src="/images/logo.webp" alt="" width={260} height={112} unoptimized />
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M6 9q2 3 0 6m4-8q3 5 0 10m4-12q4 7 0 14m4-16q5 9 0 18" />
            </svg>
            <div>Member <span>High Life Rewards</span></div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rewards" id="rewards">
      <div className="wrap">
        <div className="rewards-head">
          <div>
            <div className="eyebrow reveal">The Best Points-Back System</div>
            <h2 className="reveal">
              Point
              <br />
              Rewards
            </h2>
            <p className="rewards-lead reveal">
              Earn <b>1 point for every $1</b> you spend. Every 100 points takes <b>$5</b> off
              your order.
            </p>
          </div>
          <Image
            className="rewards-x2 reveal"
            src="/images/rewards-x2.webp"
            alt=""
            width={720}
            height={380}
            sizes="(max-width: 700px) 62vw, 330px"
          />
        </div>

        <ol className="rewards-tiers reveal" aria-label="What your points are worth">
          {TIERS.map((t) => (
            <li className="rtier" key={t.points}>
              <span className="rtier-pts">{t.points}</span>
              <span className="rtier-unit">points</span>
              <span className="rtier-off">${t.off} off</span>
            </li>
          ))}
          <li className="rtier rtier-more">
            <span className="rtier-pts">400</span>
            <span className="rtier-unit">
              points, <span className="rtier-nobr">and so on</span>
            </span>
            <span className="rtier-off">$20 off</span>
          </li>
        </ol>

        <div className="rewards-foot reveal">
          <p className="rewards-tag">Save when you spend.</p>
          <ul className="rewards-fine">
            <li>Points can be redeemed on select sale items.</li>
            <li>Points can&rsquo;t be combined with store-wide sale events.</li>
          </ul>
        </div>

        <div className="member" id="member-discounts">
          <div className="member-copy">
            <div className="eyebrow reveal">Member Discounts</div>
            <h3 className="member-title reveal">
              Giving back to the <span className="member-nobreak">hard-working</span> people of
              our communities
            </h3>
            <p className="member-deal reveal">
              <span className="member-pct">{MEMBER_OFF}</span> every visit &mdash; it stays on
              your account profile.
            </p>
            <p className="member-how reveal">
              Show a valid ID or proof at the counter once and we&rsquo;ll add it to your
              account. It&rsquo;s applied automatically every visit after that.
            </p>
          </div>
          <ul className="member-groups reveal" aria-label={`Who gets ${MEMBER_OFF}`}>
            {GROUPS.map((g) => (
              <li className="mgroup" key={g.label}>
                <svg
                  className="mgroup-icon"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  focusable="false"
                >
                  {g.icon.map((d) => (
                    <path d={d} key={d} />
                  ))}
                </svg>
                <span className="mgroup-label">{g.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
