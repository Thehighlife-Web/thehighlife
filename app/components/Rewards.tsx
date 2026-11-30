import Image from "next/image";

/**
 * Homepage: the points rewards program, just before "Retail, Done Right".
 *
 * 1 point per $1; every 100 points is $5 off. The chrome "X2" art
 * (public/images/rewards-x2.webp — cut out of its white background so the green
 * glow sits on the dark page) pops in when the section scrolls into view: it's a
 * .reveal, so ScrollEffects adds .in, and globals.css ("point rewards") gives it
 * its own springy entrance and a slow float.
 *
 * NY rules allow loyalty programs; no game-style mechanics here. Have compliance
 * read any change to the wording below before it goes live.
 */
const TIERS = [
  { points: 100, off: 5 },
  { points: 200, off: 10 },
  { points: 300, off: 15 },
];

export default function Rewards() {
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
            <span className="rtier-pts">+100</span>
            <span className="rtier-unit">and so on</span>
            <span className="rtier-off">+$5 more</span>
          </li>
        </ol>

        <div className="rewards-foot reveal">
          <p className="rewards-tag">Save when you spend.</p>
          <ul className="rewards-fine">
            <li>Points can be redeemed on select sale items.</li>
            <li>Points can&rsquo;t be combined with store-wide sale events.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
