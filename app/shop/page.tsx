import type { Metadata } from "next";
import { connection } from "next/server";
import Nav from "../components/Nav";
import HeaderClearance from "../components/HeaderClearance";
import Footer from "../components/Footer";
import { categories, categoryMenuHref } from "@/data/site";
import { getMenu } from "@/lib/proteus";

export const metadata: Metadata = {
  title: "Shop by Category | The High Life Dispensary",
  description:
    "Shop flower, pre-rolls, vapes, edibles, concentrate and topicals at The High Life Dispensary, West Babylon NY. 21+.",
};

export default async function ShopPage() {
  // Never freeze unavailable inventory into a static page during a build.
  await connection();
  const { products, live } = await getMenu();

  const counts = new Map<string, number>();
  for (const p of products) {
    counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    // The category strip also links directly to Drinks, a child of Edibles.
    if (p.category !== "drinks" && /drink|beverage/i.test(p.proteusCategory ?? "")) {
      counts.set("drinks", (counts.get("drinks") ?? 0) + 1);
    }
  }

  return (
    <>
      <div className="rail" id="rail" />
      <Nav />
      <HeaderClearance />

      <main className="page hl-info" id="top">
        <div className="wrap">
          <h1>Shop by category</h1>
          <p className="page-lead">
            {live
              ? "Counts below are live — they reflect exactly what's on our shelves right now."
              : "Pick a category to browse the menu."}
          </p>

          <div className="catgrid">
            {categories.map((c) => {
              const n = counts.get(c.slug) ?? 0;
              return (
                <a
                  className={`cat${c.image ? "" : " no-photo"}`}
                  key={c.slug}
                  href={categoryMenuHref(c.slug)}
                  style={c.image ? { backgroundImage: `url('${c.image}')` } : undefined}
                >
                  <h2>{c.name}</h2>
                  <p>{c.desc}</p>
                  {n > 0 && <span className="cat-count">{n} in stock</span>}
                </a>
              );
            })}
          </div>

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
