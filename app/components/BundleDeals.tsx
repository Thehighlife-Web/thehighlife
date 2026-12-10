import { getBundles } from "@/lib/bundles";
import BundleAddButton from "./BundleAddButton";

/**
 * "Bundle Deals" at the top of the Deals page: each bundle deal (a Proteus deal
 * named "… BUNDLE …" — lib/bundle-rules.ts) as a tile with its items and one
 * "Add whole bundle to cart" button. Nothing is rendered when there are none.
 */
export default async function BundleDeals() {
  const bundles = await getBundles();
  if (bundles.length === 0) return null;

  return (
    <section className="bundles" aria-labelledby="bundles-h">
      <h3 id="bundles-h" className="bundles-h">
        Bundle Deals
      </h3>
      <div className="bundles-grid">
        {bundles.map((b) => (
          <article key={b.id} className="bundle">
            <header className="bundle-head">
              <h4 className="bundle-title">{b.title}</h4>
              {b.badge && <span className="bundle-badge">{b.badge}</span>}
            </header>
            <ul className="bundle-items">
              {b.items.map((item) => (
                <li key={item.id} className="bundle-item">
                  <span className="bundle-photo">
                    {item.imageUrl && (
                      // Product photos come from Proteus's image CDN, which isn't on
                      // next/image's allow-list; they're already sized (400px).
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.imageUrl} alt="" loading="lazy" decoding="async" />
                    )}
                  </span>
                  <span className="bundle-item-name">{item.name}</span>
                </li>
              ))}
            </ul>
            <BundleAddButton
              soldOut={b.soldOut}
              items={b.items.map(({ id, name, cartPrice }) => ({ id, name, price: cartPrice }))}
            />
          </article>
        ))}
      </div>
    </section>
  );
}
