import type { Metadata } from "next";
import { connection } from "next/server";
import Nav from "../components/Nav";
import HeaderClearance from "../components/HeaderClearance";
import Footer from "../components/Footer";
import { getMenu } from "@/lib/proteus";
import { categoryMenuHref, store } from "@/data/site";
import BrowseGrid from "../components/BrowseGrid";

export const metadata: Metadata = {
  title: "Merch & Accessories | The High Life Dispensary",
  description:
    "Batteries, grinders, papers, lighters and High Life gear at our West Babylon, NY dispensary. 21+.",
};

/** Proteus category slugs that count as merch/accessories. */
const MERCH_SLUGS = ["accessories"];

export default async function MerchPage() {
  // Never freeze unavailable inventory into a static page during a build.
  await connection();
  const { products, live } = await getMenu();
  const merch = products.filter((p) => MERCH_SLUGS.includes(p.category));

  return (
    <>
      <div className="rail" id="rail" />
      <Nav />
      <HeaderClearance />

      <main className="menu-page hl-info" id="top">
        <div className="wrap">
          <h1>Merch &amp; Accessories</h1>

          {!live ? (
            <p className="menu-note warn">
              We can&rsquo;t check stock right now. <a href="/visit">Visit the shop</a> or{" "}
              <a href={`mailto:${store.email}`}>email us</a> for availability.
            </p>
          ) : merch.length === 0 ? (
            <p className="menu-note warn">Nothing in stock in this category right now.</p>
          ) : (
            <>
              <p className="menu-note ok">
                <b>{merch.length}</b> {merch.length === 1 ? "item" : "items"} in stock — batteries,
                grinders, papers, lighters and High Life gear.
              </p>
              <BrowseGrid products={merch} shopHref={categoryMenuHref("accessories")} />
            </>
          )}

          <p className="menu-legal">
            Accessories are not cannabis products. Menu reflects current in-store inventory and may
            change without notice. Prices exclude tax. In-store pickup only — pay at the counter.
          </p>
        </div>
      </main>

      <Footer />
    </>
  );
}
