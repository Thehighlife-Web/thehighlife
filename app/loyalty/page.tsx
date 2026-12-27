import type { Metadata } from "next";
import ScrollEffects from "../components/ScrollEffects";
import Nav from "../components/Nav";
import HeaderClearance from "../components/HeaderClearance";
import Rewards from "../components/Rewards";
import Footer from "../components/Footer";
import { store } from "@/data/site";

export const metadata: Metadata = {
  title: "Loyalty | The High Life Dispensary — West Babylon, NY",
  description:
    "Earn 1 point for every $1 you spend at The High Life — every 100 points is $5 off. Plus 15% off every visit for fire department, medical staff, law enforcement, veterans, seniors and teachers.",
  alternates: { canonical: "/loyalty" },
};

/**
 * /loyalty — everything that saves a regular money, on one page: the points
 * program and the 15% member discounts. Both come from components/Rewards.tsx,
 * which also renders the homepage summary, so point values stay in one place and the
 * two pages can't drift apart. Change the program there, not here.
 *
 * ScrollEffects is needed: the Rewards section fades in with .reveal, which
 * stays invisible until ScrollEffects marks it .in.
 */
export default function LoyaltyPage() {
  return (
    <>
      <ScrollEffects />
      <div className="rail" id="rail" />
      <Nav />
      <HeaderClearance />

      <main className="hl-info" id="top">
        <section className="page loyalty-hero">
          <div className="wrap">
            <div className="eyebrow">The High Life</div>
            <h1 className="loyalty-title">Loyalty</h1>
            <p className="page-lead">
              Two ways to save every time you shop with us: earn points on every dollar you spend,
              and 15% off every visit for the hard-working people of our communities.
            </p>
            {/* A div, not <nav>: globals.css pins every <nav> to the top as the header. */}
            <div className="loyalty-jump" role="navigation" aria-label="On this page">
              <a href="#rewards">
                <b>Point Rewards</b>
                <span>1 point per $1 · 100 points = $5 off</span>
              </a>
              <a href="#member-discounts">
                <b>Member Discounts</b>
                <span>15% off every visit</span>
              </a>
            </div>
          </div>
        </section>

        <Rewards />

        <section className="loyalty-cta">
          <div className="wrap">
            <div className="page-cta">
              <a className="btn primary" href="/menu">
                Browse The Menu →
              </a>
              <a className="btn ghost" href="/visit">
                Visit The Shop
              </a>
            </div>
            <p className="menu-legal">
              {store.name} is licensed by the New York State Office of Cannabis Management, NYS OCM#{" "}
              {store.license}. We sell to adults 21 and older only, with valid government-issued ID.
            </p>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
