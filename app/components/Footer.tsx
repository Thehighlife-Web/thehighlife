import Image from "next/image";

import { store } from "@/data/site";

// Full navigation lets JSCart dispose of its per-page listeners.
const home = "/";

export default function Footer() {
  return (
    <footer className="hl-footer">
      <div className="wrap">
        <div className="hl-footer-top">
          <a href={home} aria-label="The High Life home">
            <Image alt={store.name} src="/images/logo.webp" width={138} height={60} unoptimized />
          </a>
          <div role="navigation" aria-label="Shop">
            <a href="/menu">Menu</a>
            <a href="/shop">Categories</a>
            <a href="/deals">Deals</a>
            <a href="/loyalty">Rewards</a>
            <a href="/merch">Merch</a>
          </div>
          <div>
            <a href={`tel:${store.phoneTel}`}>{store.phone}</a>
            <a href={`mailto:${store.email}`}>{store.email}</a>
          </div>
        </div>
        <div className="hl-footer-row">
          <a href={store.mapsUrl} target="_blank" rel="noopener noreferrer">
            {store.addressLine1}, {store.addressLine2}
          </a>
          <a href="#top">Back to top</a>
        </div>
        <div className="footlinks" role="navigation" aria-label="Store information and policies">
          <a href="/about">About</a>
          <a href="/visit">Visit</a>
          <a href="/faq">FAQ</a>
          <a href="/privacy">Privacy Policy</a>
          <a href="/terms">Terms of Service</a>
        </div>
        <p>{store.legal}</p>
      </div>
    </footer>
  );
}
