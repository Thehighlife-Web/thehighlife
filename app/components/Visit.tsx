import { store } from "@/data/site";
import StoreMap from "./StoreMap";
import StoreTour from "./StoreTour";
import Hours from "./Hours";

export default function Visit() {
  return (
    <section className="hl-visit" id="visit">
      <div>
        <p className="hl-kicker">Visit the shop</p>
        <h2>West Babylon, NY</h2>
        <a className="addr-link" href={store.mapsUrl} target="_blank" rel="noopener noreferrer">
          {store.addressLine1}, {store.addressLine2}
        </a>
        <Hours />
        <p>Adults 21+ only. Bring a valid government-issued ID.</p>
        <div className="hl-contact">
          <a className="hl-more" href={store.mapsUrl} target="_blank" rel="noopener noreferrer">Get directions</a>
          <a className="hl-more" href={`mailto:${store.email}`}>Email the shop</a>
        </div>
      </div>
      <div className="hl-visit-media">
        <StoreTour />
        <StoreMap />
      </div>
    </section>
  );
}
