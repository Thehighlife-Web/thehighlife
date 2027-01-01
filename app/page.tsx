import ScrollEffects from "./components/ScrollEffects";
import Nav from "./components/Nav";
import PromoBanner from "./components/PromoBanner";
import StorePromotion from "./components/StorePromotion";
import HeaderClearance from "./components/HeaderClearance";
import StorefrontHero from "./components/StorefrontHero";
import PriceMatch from "./components/PriceMatch";
import { Marquee, DealsBand } from "./components/Deals";
import LiveShelf from "./components/LiveShelf";
import Categories from "./components/Categories";
import NewArrivals from "./components/NewArrivals";
import Rewards from "./components/Rewards";
import Reviews from "./components/Reviews";
import Stats from "./components/Stats";
import Visit from "./components/Visit";
import Footer from "./components/Footer";

// Check timed promotions and special store hours on each request.
export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <>
      <ScrollEffects />
      <div className="rail" id="rail" />
      <Nav />
      <HeaderClearance />
      <main className="hl-home below-header" id="top">
        <StorePromotion home />
        <PromoBanner />
        <div className="hl-hero-group">
          <StorefrontHero />
          <PriceMatch home />
        </div>
        <Categories />
        <NewArrivals />
        <Marquee />
        <DealsBand />
        <LiveShelf />
        <Rewards compact />
        <Visit />
        <Reviews />
        <Stats />
      </main>
      <Footer />
    </>
  );
}
