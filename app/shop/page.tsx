import type { Metadata } from "next";
import Nav from "../components/Nav";
import StorePromotion from "../components/StorePromotion";
import HeaderClearance from "../components/HeaderClearance";
import Footer from "../components/Footer";
import CategoryGrid from "./CategoryGrid";

export const metadata: Metadata = {
  title: "Shop by Category | The High Life Dispensary",
  description:
    "Shop flower, pre-rolls, vapes, edibles, concentrate and topicals at The High Life Dispensary, West Babylon NY. 21+.",
};

export default function ShopPage() {
  return (
    <>
      <div className="rail" id="rail" />
      <Nav />
      <HeaderClearance />

      <main className="page hl-info" id="top">
        <div className="wrap">
          <StorePromotion />
          <h1>Shop by category</h1>
          <p className="page-lead">
            Pick a category to see what’s available. Counts update about every 15 minutes.
          </p>
          <CategoryGrid />

          <div className="page-cta">
            <a className="btn primary" href="/menu">
              See Everything In Stock →
            </a>
            <a className="btn ghost" href="/deals">
              This Week&rsquo;s Deals
            </a>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
