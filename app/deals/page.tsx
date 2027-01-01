import type { Metadata } from "next";
import styles from "./deals.module.css";
import Nav from "../components/Nav";
import StorePromotion from "../components/StorePromotion";
import PriceMatch from "../components/PriceMatch";
import Footer from "../components/Footer";
import ProteusShop from "../components/ProteusShop";
import DealsLinkBridge from "../components/DealsLinkBridge";
import BundleDeals from "../components/BundleDeals";
import { PROTEUS_STOCK_WEBSITE } from "@/data/proteus-stock";

export const metadata: Metadata = {
  title: "Deals | The High Life Dispensary",
  description:
    "This week's cannabis deals at The High Life Dispensary in West Babylon, NY — straight from our shop. 21+.",
};

/**
 * The deals page embeds the real JSCart widget and shows ONLY its native
 * "Today's Deals" section (the `.deals-only` CSS in globals.css hides the rest of
 * the shop chrome). This renders the store's actual deals directly from JSCart —
 * reliable, always current, and clickable — instead of custom cards.
 *
 * While running stock Proteus (data/proteus-stock.ts) the `.deals-only` rules
 * don't match the stock container, so this shows the full stock shop, and deal
 * cards filter it in place the way Proteus built them — which is why the link
 * bridge is off too.
 */
/** Render per request — see the note in app/page.tsx. The deals here come live
 *  from Proteus, so a page baked at build time would show a stale shelf. */
export const dynamic = "force-dynamic";

export default function DealsPage() {
  return (
    <>
      <div className="rail" id="rail" />
      <Nav />

      <main className="page" id="top">
        <div className="wrap order-wrap">
          <StorePromotion />
          <PriceMatch />
          <h1 className={styles.title}>This week&rsquo;s deals</h1>
          <p className={styles.note}>Choose a deal to see eligible items. Offers may change.</p>

          {/* Bundle deals ("… BUNDLE …" in Proteus): one tap adds the whole bundle. */}
          <BundleDeals />

          <div className={`deals-only ${styles.grid}`}>
            {!PROTEUS_STOCK_WEBSITE && <DealsLinkBridge />}
            <ProteusShop />
          </div>

          <p className="menu-legal">
            Deals are subject to change and availability. Cannot always be combined with other
            offers — ask in store. Prices exclude tax. Must be 21+ with valid government ID.
          </p>
        </div>
      </main>

      <Footer />
    </>
  );
}
