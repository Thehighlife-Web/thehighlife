import { getOrderTypes } from "@/lib/orderTypes";

// Match the choices in the order picker. Next deduplicates the shared
// locations GET with the layout while rendering the same request.
export default async function StorefrontHero() {
  const options = await getOrderTypes();
  const services = options.map(({ token, label }) =>
    token === "pickup" ? "pickup" : label.toLowerCase()
  );
  const line = new Intl.ListFormat("en", { style: "short", type: "conjunction" }).format(services).replace(", & ", " & ");

  return (
    <header className="hl-hero">
      {/* Two distinct compositions, pre-sized and encoded as WebP. */}
      <picture>
        <source media="(max-width: 650px)" srcSet="/images/storefront/high-mobile.webp" width={1072} height={1467} />
        <img src="/images/storefront/high-life.webp" width={2172} height={724} alt="The High Life storefront among clouds with a glowing green sign" fetchPriority="high" />
      </picture>
      <div className="hl-hero-copy">
        <h1>
          <span>Escape to
            <svg className="hl-glints" aria-hidden="true" viewBox="0 0 56 42">
              <path d="M19 5Q22 20 36 23Q22 26 19 40Q16 26 2 23Q16 20 19 5Z" />
              <path fill="var(--hl-green)" d="M45 1Q47 9 55 11Q47 13 45 21Q43 13 35 11Q43 9 45 1Z" />
            </svg>
          </span>{" "}
          <span>The High Life</span>
        </h1>
        <p>{line.charAt(0).toUpperCase() + line.slice(1)} in West&nbsp;Babylon,&nbsp;NY.</p>
        <div className="hl-hero-actions">
          <a className="hl-pill" href="/menu">Shop the menu</a>
          <a className="hl-pill hl-white" href="/deals">
            <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 3h9l9 9a1.8 1.8 0 0 1 0 2.5L14.5 21a1.8 1.8 0 0 1-2.5 0l-9-9Z" />
              <circle cx="8" cy="8" r="1" />
            </svg>
            View deals
          </a>
        </div>
      </div>
    </header>
  );
}
