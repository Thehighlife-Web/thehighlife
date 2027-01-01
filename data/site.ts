/**
 * ─────────────────────────────────────────────────────────────
 *  THE HIGH LIFE DISPENSARY — SITE CONTENT
 * ─────────────────────────────────────────────────────────────
 *  This is the ONLY file you need to touch for normal updates.
 *  Change the deals each week here, then redeploy.
 *
 *  Products / prices / stock are NOT here — those come live
 *  from the Proteus 420 API on the menu page.
 * ─────────────────────────────────────────────────────────────
 */

/**
 * Microsoft Clarity project id (click heatmaps + session recordings; dashboard at
 * clarity.microsoft.com). Public, not a secret: it's in every page's source.
 * Set to "" to switch Clarity off. See app/components/ClarityScript.tsx.
 */
export const clarityId = "zoj21txk5e";

/**
 * Google Analytics 4 Measurement ID (traffic: visitors, sources, pages; dashboard
 * at analytics.google.com). Public, not a secret. Set to "" to switch GA off.
 * See app/components/GoogleAnalytics.tsx.
 */
export const gaId = "G-PH4NLJ1L7X";

// Google Maps listing for The High Life, 1300 Wellwood Ave, West Babylon.
// Keep direct links usable even when the Places service is unavailable.
export const googlePlaceId = "ChIJb2q4vukr6IkRDX3Do6EQWU8";
const mapsPlace = "0x89e82be9beb86a6f:0x4f5910a1a3c37d0d";
export const reviewLinks = {
  read: `https://www.google.com/maps/place//data=!4m4!3m3!1s${mapsPlace}!9m1!1b1`,
  write: `https://www.google.com/maps/place//data=!4m3!3m2!1s${mapsPlace}!12e1`,
};

const ADDRESS_1 = "1300 Wellwood Ave";
const ADDRESS_2 = "West Babylon, NY 11704";

export const store = {
  name: "The High Life Dispensary",
  addressLine1: ADDRESS_1,
  addressLine2: ADDRESS_2,
  /**
   * Where every address on the site points when it's tapped — the footer, the
   * Visit section and page, and the promo pop-up. On a phone this hands straight
   * over to the Maps app with directions ready.
   *
   * ONE url for all of them on purpose: there used to be two spellings of it
   * (`/maps/search/?api=1&query=` on the Visit page and `maps.google.com/?q=`
   * in the Visit section, the second one missing the ZIP), which is how a store
   * move ends up half-corrected. This is Google's documented Maps URL form, and
   * it's built from the lines above so the address can only be changed in one
   * place.
   */
  mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${ADDRESS_1}, ${ADDRESS_2}`,
  )}`,
  email: "customerservice@thehighlifeny.com",
  /** Shown big in the footer of every page. Tapping it on a phone dials the store. */
  phone: "(631) 270-4989",
  phoneTel: "+16312704989",
  license: "OCM-CAURD-25-000277-D1",
  legal:
    "The High Life™ is a trademark of Hydro Phonics, LLC. West Babylon NY. ©2026 All Rights Reserved. NYS OCM#: OCM-CAURD-25-000277-D1. All products, trademarks, service marks, trade names, and logos appearing on this site remain the property of their respective owners. For use only by adults 21 and older.",
};

/** Monday-first. `label` is what shows on the site. */
export const hours = [
  { day: "Mon", label: "9 AM — 9 PM" },
  { day: "Tue", label: "9 AM — 9 PM" },
  { day: "Wed", label: "9 AM — 9 PM" },
  { day: "Thu", label: "9 AM — 9 PM" },
  { day: "Fri", label: "9 AM — 9 PM" },
  { day: "Sat", label: "9 AM — 9 PM" },
  { day: "Sun", label: "10 AM — 8 PM" },
];

/**
 * ── HOLIDAY HOURS ──
 *
 * One day this week that isn't the usual. That day's row in the hours table
 * shows this instead (and the in-store screens show the time).
 *
 * ⚠️ IT PUTS ITSELF BACK at `endsAt`. The table is by weekday, not by date, so
 * don't set it more than six days ahead or it will be read as the wrong week.
 * Eastern offset in full: -05:00 in winter (EST), -04:00 in summer (EDT). Set to
 * null to clear it early.
 */
export const specialHours: { day: string; label: string; note: string; endsAt: string } | null = {
  day: "Fri",
  label: "10 AM — 9 PM",
  note: "Christmas Day",
  // Midnight at the end of Friday 25 December 2026, Eastern.
  endsAt: "2026-12-26T00:00:00-05:00",
};

/** The week's hours, with the holiday's in place of the usual until it's over. */
export function hoursNow(now: Date = new Date()): { day: string; label: string; note?: string }[] {
  const s = specialHours;
  if (!s || now >= new Date(s.endsAt)) return hours;
  return hours.map((h) => (h.day === s.day ? { day: s.day, label: s.label, note: s.note } : h));
}

/**
 * ── SHOP CATEGORY BAR ──
 * The sticky green category banner under the header. IDs are JSCart's REAL
 * top-level category IDs (from the widget's getCategories), so each link opens
 * the shop already filtered to that category: /menu#view=products&cat=<id>.
 * "All Deals" routes to the deals page. Update this list if you add or rename a
 * top-level category in Proteus.
 */
export const shopCategories: { label: string; href: string }[] = [
  { label: "All Deals", href: "/deals" },
  { label: "Prerolls", href: "/menu#view=products&cat=9" },
  { label: "Flower", href: "/menu#view=products&cat=8" },
  { label: "Vapes", href: "/menu#view=products&cat=6" },
  { label: "Edibles", href: "/menu#view=products&cat=4" },
  // Drinks (13) is a child of Edibles in Proteus, hence its place in the strip.
  { label: "Drinks", href: "/menu#view=products&cat=13" },
  { label: "Concentrates", href: "/menu#view=products&cat=11" },
  { label: "Tinctures", href: "/menu#view=products&cat=12" },
  { label: "Topicals", href: "/menu#view=products&cat=7" },
  { label: "CBD", href: "/menu#view=products&cat=5" },
  { label: "Accessories", href: "/menu#view=products&cat=15" },
];

/**
 * ── HOMEPAGE HERO PROMO ──
 *
 * Replaces the hero's headline ("West Babylon's Neighborhood Dispensary") with a
 * campaign banner: public/images/grand-opening-hero.webp. The storefront photo,
 * the buttons and the scroll cue stay as they are.
 *
 * ⚠️ IT PUTS ITSELF BACK at `endsAt` — the normal headline returns with nothing
 * to remember. Set to null to bring the headline back sooner.
 *
 * Kept separate from `promoPopup` below on purpose, so the banner and the pop-up
 * can be switched off independently. They end at the same moment today.
 *
 * ⚠️ DORMANT: the homepage hero was removed on 3 Oct 2026 (the video opens the
 * page now), so nothing reads this at the moment. It is kept, with Hero.tsx, so
 * the hero can be put back without rebuilding the campaign wiring.
 */
export const heroPromo: { alt: string; endsAt: string } | null = {
  alt: "Grand Opening at The High Life Dispensary, West Babylon's legal cannabis dispensary — October 3rd and 4th, Saturday and Sunday. Live DJ, food, giveaways and pop-ups. 1300 Wellwood Ave, West Babylon. Open Monday to Saturday 9 AM to 9 PM, Sunday 10 AM to 8 PM. 21+ with valid ID.",
  // Sunday 4 October 2026, 8:00 PM Eastern — Sunday closing time.
  endsAt: "2026-10-04T20:00:00-04:00",
};

/**
 * ── THE SCROLLING STRIP (homepage, under the video) ──
 *
 * What's on right now, in the green strip. These lines go IN FRONT of the strip's
 * standing deal lines (components/Deals.tsx), so it cycles through the event and
 * then the usual deals, over and over.
 *
 * ⚠️ IT TAKES ITSELF DOWN at `endsAt` and the strip goes back to the deal lines on
 * its own — nobody has to remember to clear it, and the site can't be left
 * advertising a weekend that's gone. Write the Eastern offset out in full: -04:00
 * in summer (EDT), -05:00 in winter (EST). Set to null to clear it early.
 *
 * Keep each line SHORT: they're set in the display face at up to 60px. The strip
 * works its speed out from their total length, so more words means a longer trip
 * round rather than a faster one.
 */
export const eventStrip: { lines: string[]; endsAt: string } | null = {
  lines: [
    "Grand Opening Event Oct 3rd – Oct 4th",
    "Exclusive BOGO Deals",
    "Brand Pop Ups",
    "Rolling Competition",
    "Food Truck",
    "And Much More",
  ],
  // Sunday 4 October 2026, 8:00 PM Eastern — the same moment as the pop-up.
  endsAt: "2026-10-04T20:00:00-04:00",
};

/**
 * ── HOMEPAGE BRAND BANNER ──
 *
 * The full-width artwork at the top of the homepage (components/PromoBanner).
 * Artwork: public/images/brass-knuckles-bogo.webp.
 *
 * ⚠️ `href` filters the menu to a COUPON by its Proteus id — the same link
 * JSCart's own deal cards use. Today coupon 7 is "Brass Knuckles 510 and AIO
 * BOGO". A deal rebuilt in Proteus gets a NEW id, and this would then quietly
 * open the wrong shelf rather than break, so check the id itself whenever the
 * artwork changes:
 *   api_cart_v2.cfm?action=deals  ->  find the deal, read its id
 *
 * Set to null to take the banner down. Whether it sits above or below the video
 * is decided in app/page.tsx — they share one wrapper, so swapping them is a
 * line move and nothing else shifts.
 */
export const promoBanner: { href: string; alt: string } | null = null;

/* Previous banners, both taken down 20 Oct 2026. Artwork is still in
 * public/images, so either is one object away from going back up:
 *
 *   VitaBudz 8ths BOGO 50% off — vitabudz-bogo.webp
 *     href: "/menu#view=products&coupon=169",
 *     alt:  "VitaBudz eighths — buy one get one 50% off. Shop the deal.",
 *
 *   Brass Knuckles 510 & AIO BOGO — brass-knuckles-bogo.webp
 *     href: "/menu#view=products&coupon=7",
 *     alt:  "Brass Knuckles 510 and AIO — buy one get one for a penny, limited
 *            time. Shop the deal.",
 *
 * For a NEW brand, three things matter:
 *  1. Look up that deal's own coupon id (api_cart_v2.cfm?action=deals). Ids are
 *     not reusable between deals, and a stale one opens the wrong shelf
 *     SILENTLY rather than failing.
 *  2. Keep href relative. The VitaBudz link was supplied pointing at
 *     thehighlife.shop — a different domain — which would have sent shoppers
 *     off this site and away from the skinned checkout.
 *  3. The banner runs edge to edge, so the artwork must be WIDE (~1920px). The
 *     VitaBudz file arrived as a 728x90 web-ad leaderboard and had to be
 *     resampled up; hand a small file to these rules and the browser stretches
 *     it to mush. See components/PromoBanner.tsx. */

/**
 * ── ANNOUNCEMENT STRIP ──
 *
 * The thin line pinned above everything, at the very top of the nav
 * (components/AnnounceBar.tsx). For one standing message — not deals, which
 * have their own rotating strip below it (dealsOfTheDay).
 *
 * Set to null to take it down. Keep it SHORT: it has to hold one line on a
 * phone without wrapping into a band.
 *
 * ⚠️ This makes the fixed header taller. The homepage video sits directly under
 * that header and measures it at runtime (components/StoreTour.tsx), so nothing
 * needs adjusting by hand — but don't reintroduce a hard-coded header height.
 */
export const announceBar: { text: string; href: string } | null = {
  text: "20% off your first delivery: code THL20",
  href: "/menu",
};

/**
 * ── POP-UP PROMO ──
 *
 * The promo shown once a day per device, straight after the 21+ gate
 * (components/PromoPopup.tsx).
 *
 * These are WORDS, not a picture. It used to show the Grand Opening flyer
 * (public/images/grand-opening.webp, still in the repo); Elijah asked on 3 Oct
 * 2026 for the message to be said in plain text instead, which also reads at any
 * size and can be read aloud by a screen reader. To go back to the flyer, put the
 * <Image> back in PromoPopup — the .promo-art rules are still in globals.css.
 *
 * ⚠️ IT TAKES ITSELF DOWN at `endsAt`, so nobody has to remember to remove it and
 * the site can't be left advertising last weekend. Write the Eastern offset out
 * in full: -04:00 in summer (EDT), -05:00 in winter (EST).
 *
 * Set to null to switch it off early. To run a different promo, change the words
 * and the date here — nothing in the component needs touching.
 *
 * Keep `title` short: it's set in the display face and wraps to three lines on a
 * phone before it starts looking wrong.
 *
 * Never shown on /kiosk or /signage — those screens are in the shop, they skip
 * the age gate, and nobody is there to close a pop-up.
 */
export type TextPromo = {
  kind?: "text";
  title: string;
  body: string;
  tagline: string;
  dates: string;
  address: string;
  href: string;
  cta: string;
  endsAt: string;
};

/**
 * A flyer: the artwork fills the pop-up and the whole picture is the link.
 * Square artwork fits best (1080×1080 or bigger). Put the file in
 * public/images/ and give its real width/height. `alt` is the flyer's words,
 * for anyone who can't see it.
 */
export type ImagePromo = {
  kind: "image";
  image: string;
  width: number;
  height: number;
  alt: string;
  href: string;
  cta: string;
  endsAt: string;
};

export const promoPopup: TextPromo | ImagePromo | null = {
  kind: "image",
  image: "/images/christmas-open.webp",
  width: 640,
  height: 640,
  alt: "We're open Christmas Eve and Christmas Day at The High Life Dispensary. December 24, 9 AM to 9 PM. December 25, 10 AM to 9 PM. Major discounts: 20% off the entire store. Stop in for last-minute gifts and tokes.",
  href: "/menu",
  cta: "Shop the menu",
  // Friday 25 December 2026, 9:00 PM Eastern: closing time on Christmas Day.
  endsAt: "2026-12-25T21:00:00-05:00",
};
// The last flyer, for reference (ended 10 Dec 2026). Its link opens one deal:
// { kind: "image", image: "/images/dime-day.webp", width: 1254, height: 1254,
//   alt: "Dime Day, December 10th, one day only: buy 1 get 1 for a dollar on all
//   Dime vapes, 2 gram all-in-one.", href: "/menu#view=products&coupon=351",
//   cta: "Shop Dime Day", endsAt: "2026-12-11T00:00:00-05:00" }
// The last text one, for reference (ended 4 Oct 2026):
// { title: "Grand Opening Is Now Live", body: "Come down to High Life, meet your
//   favorite brands, and get exclusive one-time deals, raffles, goodie bags and
//   much more.", tagline: "Escape to The High Life", dates: "Oct 3rd – Oct 4th",
//   address: "1300 Wellwood Ave, West Babylon", href: "/deals", cta: "See the deals",
//   endsAt: "2026-10-04T20:00:00-04:00" }

/**
 * ── HOMEPAGE LIVE ROW TABS ──
 *
 * The tabs over the homepage's live product row (components/LiveShopRow). Each
 * one drives the SAME JSCart shop already on the page — it can only run once per
 * page — so only one tab's products show at a time, every one of them real
 * tiles with a working Add button.
 *
 *   onsale    → JSCart's showOnSale(), ordered biggest saving first (ProteusSortFix)
 *   category  → filterByCategory(cat), ordered Best Sellers. `cat` is JSCart's real
 *               category id — the same ones as `shopCategories` above.
 *   top       → ten in-stock items in Proteus Best Sellers order across categories
 *
 * Reorder or swap these freely; the first one is what the row opens on (if
 * nothing is on sale, the On Sale tab drops out and the next one opens).
 */
export type LiveRowTab =
  | { key: "onsale"; label: string }
  | { key: "category"; label: string; cat: number }
  | { key: "top"; label: string };

export const liveRowTabs: LiveRowTab[] = [
  { key: "onsale", label: "On Sale" },
  { key: "category", label: "Flower", cat: 8 },
  { key: "category", label: "Prerolls", cat: 9 },
  { key: "category", label: "Vapes", cat: 6 },
  { key: "category", label: "Edibles", cat: 4 },
  { key: "top", label: "Top Sellers" },
];

/**
 * ── YOUR COUPONS FROM PROTEUS ──
 *
 * These mirror Proteus → Coupon Management, so this list is easy to keep in
 * sync by hand. Field names match Proteus's columns on purpose: when they
 * expose a coupons API endpoint, this becomes a drop-in swap.
 *
 * `featured: true` → also shows in the sliding gallery on the homepage.
 *                    Everything here shows on /deals.
 *
 * ⚠️ Only list coupons whose Usability is "On Website" or "Everywhere".
 * ⚠️ Compliance: no gamification, nothing aimed at under-21, no below-fair-
 *    market pricing. Keep records of what you advertise.
 */
export type Deal = {
  /** brand chip on the card */
  tag: string;
  name: string;
  desc: string;
  /** the big green badge */
  value: string;
  valid: string;
  /** Proteus coupon code */
  code: string;
  /** Proteus coupon type */
  type: "percent" | "dollar" | "bogo" | "bundle";
  /** show in the homepage gallery too */
  featured?: boolean;
  /** extra brand spellings to match, when Proteus differs from `tag` */
  brandMatch?: string[];
};

export const deals: Deal[] = [
  // ── percent off ──────────────────────────────────────────────────────
  { tag: "Airo", name: "Airo 25% Off", desc: "25% off all Airo products", value: "25%", valid: "All week", code: "Airo 25", type: "percent", featured: true },
  { tag: "Puff", name: "Puff Pre-Rolls 40% Off", desc: "40% off all Puff pre-rolls", value: "40%", valid: "All week", code: "puff40", type: "percent", featured: true },
  { tag: "Old Pal", name: "Old Pal Grand Opening 30%", desc: "30% off Old Pal for our grand opening", value: "30%", valid: "Grand opening", code: "OPGOS30%", type: "percent", featured: true },
  { tag: "Stiiizy", name: "Stiiizy 20% Off Vapes", desc: "20% off all Stiiizy vapes", value: "20%", valid: "All week", code: "Stiiizy20%", type: "percent", featured: true },
  { tag: "Rove", name: "Rove Pre-Rolls 25%", desc: "25% off Rove pre-rolls", value: "25%", valid: "All week", code: "ROVEPR25", type: "percent", featured: true },
  { tag: "Fernway", name: "Fernway 20% Off", desc: "20% off all Fernway", value: "20%", valid: "All week", code: "fern 20", type: "percent" },
  { tag: "Picc", name: "Picc 20% Off", desc: "20% off all Picc products", value: "20%", valid: "All week", code: "PICC20", type: "percent" },
  { tag: "Chocolate", name: "All That Chocolate 20%", desc: "20% off All That Chocolate", value: "20%", valid: "All week", code: "ATC20", type: "percent" },
  { tag: "Jetty", name: "Jetty 15% Off", desc: "15% off all Jetty products", value: "15%", valid: "All week", code: "Jetty15", type: "percent" },
  { tag: "MFNY", name: "MFNY 10% Off", desc: "10% off all MFNY products", value: "10%", valid: "All week", code: "MFNY10", type: "percent" },
  { tag: "Synergy", name: "Synergy 10% Flower", desc: "10% off Synergy flower", value: "10%", valid: "All week", code: "SYN10", type: "percent" },

  // ── dollar off & bundles ─────────────────────────────────────────────
  { tag: "Halara", name: "Halara $10 Off", desc: "$10 off Halara for our grand opening", value: "$10", valid: "Grand opening", code: "Halara10$", type: "dollar", featured: true },
  { tag: "WANA", name: "WANA 2 For $40", desc: "Any two WANA products for $40", value: "2/$40", valid: "All week", code: "WANA40", type: "bundle", featured: true },
  { tag: "KOA", name: "KOA 2 For $90", desc: "Any two KOA products for $90", value: "2/$90", valid: "All week", code: "KOA90", type: "bundle" },
  { tag: "Mini Mart", name: "Mini Mart 2 For $40", desc: "Get any two Mini Mart for $40", value: "2/$40", valid: "All week", code: "MM2for40", type: "bundle" },
  // Proteus spells it "Lost Farm" (singular). Nothing in stock as of 7/21 —
  // the deal page says so rather than showing an empty grid.
  { tag: "Lost Farms", name: "Lost Farms Buy 3 Get 1", desc: "Buy any three Lost Farms, get the fourth free", value: "3+1", valid: "All week", code: "lostfarms3forfree", type: "bundle", brandMatch: ["Lost Farm"] },

  // ── BOGO ─────────────────────────────────────────────────────────────
  { tag: "High Falls", name: "High Falls 3.5g BOGO", desc: "Buy one High Falls 3.5g, get one", value: "BOGO", valid: "All week", code: "HFBOGO", type: "bogo", featured: true },
  { tag: "BigBuzz", name: "BigBuzz BOGO 50%", desc: "Buy one BigBuzz, get one 50% off", value: "BOGO 50%", valid: "All week", code: "BBB50", type: "bogo" },
  { tag: "MyHi", name: "MyHi BOGO 50%", desc: "Buy one MyHi, get one 50% off", value: "BOGO 50%", valid: "All week", code: "MYHIBOGO50", type: "bogo" },
  { tag: "MyHi", name: "Thirsty Thursday BOGO", desc: "MyHi buy one get one, Thursdays only", value: "BOGO", valid: "Thursdays", code: "MYHIBOGO", type: "bogo" },
  { tag: "Chew & Chill", name: "Chew And Chill BOGO", desc: "Buy one get one, Thursday through Sunday", value: "BOGO", valid: "Thurs – Sun", code: "chew4chillThurs-Sunday", type: "bogo" },
  { tag: "Sunday", name: "Sunday BOGO 50%", desc: "Buy one Sunday, get one 50% off", value: "BOGO 50%", valid: "All week", code: "Sunday50", type: "bogo" },
  { tag: "Sacci", name: "Sacci AIO BOGO 50%", desc: "Buy one Sacci AIO, get one 50% off", value: "BOGO 50%", valid: "All week", code: "145479213967", type: "bogo" },
  { tag: "Brass Knuckles", name: "Brass Knuckles BOGO", desc: "Buy one Brass Knuckles, get one", value: "BOGO", valid: "All week", code: "BRASSKULESBOGO", type: "bogo" },
  { tag: "BudJet", name: "BudJet BOGO", desc: "Buy one BudJet, get one", value: "BOGO", valid: "All week", code: "BudBOGO", type: "bogo" },
  { tag: "High5", name: "High5 BOGO", desc: "Buy one High5, get one", value: "BOGO", valid: "All week", code: "HI5BOGO", type: "bogo" },
  { tag: "Miss Perry", name: "Miss Perry BOGO", desc: "Buy one Miss Perry, get one", value: "BOGO", valid: "All week", code: "PERRYBOGO", type: "bogo" },
  { tag: "Mac Pharms", name: "Mac Pharms BOGO Pre-Rolls", desc: "Buy one Mac Pharms pre-roll, get one", value: "BOGO", valid: "All week", code: "MACPRBOGO", type: "bogo" },
  { tag: "VitaBudz", name: "VitaBudz Gummy BOGO", desc: "Buy one VitaBudz gummy, get one", value: "BOGO", valid: "All week", code: "VitabudzBOGO", type: "bogo" },
  // "TheOne" is stocked under the brand "ALL STATE" in Proteus.
  { tag: "TheOne", name: "TheOne BOGO AIO", desc: "Buy one TheOne, get an AIO", value: "BOGO", valid: "All week", code: "THEONEBOGO", type: "bogo", brandMatch: ["All State"] },
  { tag: "Animal House", name: "Animal House Buy 1 Get 1 30%", desc: "Buy one Animal House, get one 30% off", value: "B1G1 30%", valid: "All week", code: "AH B1GO30OFF", type: "bogo" },
  { tag: "Fernway", name: "Fernway 510 Stylus BOGO", desc: "Buy one Fernway, get a 510 stylus", value: "BOGO", valid: "All week", code: "Fernway BOGO Stylus", type: "bogo" },
  { tag: "Eureka", name: "Eureka Starter Kit + Pod", desc: "Buy any Eureka starter kit, get a pod 50% off", value: "50%", valid: "All week", code: "EUREKAPODS", type: "bogo" },
  { tag: "Juniper Jill", name: "Juniper Jill Pre-Roll 50%", desc: "Buy any Juniper Jill item, get a pre-roll 50% off", value: "50%", valid: "All week", code: "JUNJILJOINT", type: "bogo" },
  { tag: "Florist Farms", name: "Florist Farms + 2pk Gummy", desc: "Buy anything from Florist Farms, get a 2pk gummy", value: "2pk", valid: "All week", code: "FF Free Gummy", type: "bogo" },

  /**
   * ⚠️ These two run in the register at $0.01, but the PRICE IS NOT ADVERTISED
   * here — a penny price on cannabis reads as a giveaway, and NY restricts
   * advertising free/nominal-price cannabis. The promo still works in store;
   * we just say "Add-On" and let the budtender apply it.
   *
   * ✏️ Confirm with your compliance contact. If they're comfortable with the
   * price being public, you can put "$0.01" back in `value` and `desc`.
   */
  { tag: "Jeeter", name: "Jeeter Pre-Roll Add-On", desc: "Buy any Jeeter and add a .5g pre-roll — ask us in store", value: "Add-On", valid: "All week", code: "jeeter.5g3", type: "bogo" },
  { tag: "Stiiizy", name: "Stiiizy 5pk Add-On", desc: "Buy a Stiiizy 5pk and add a single — ask us in store", value: "Add-On", valid: "All week", code: "597949746919", type: "bogo" },
];

/** The subset shown in the homepage sliding gallery. */
export const featuredDeals: Deal[] = deals.filter((d) => d.featured);

/** URL-safe id for a deal, used by /deals/[slug]. */
export function dealSlug(d: Deal): string {
  return d.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function findDealBySlug(slug: string): Deal | undefined {
  return deals.find((d) => dealSlug(d) === slug);
}

/**
 * The JSCart brand slug a deal points at, so a deal can deep-link the shop
 * straight to that brand: `/menu#view=products&brand=<slug>`. JSCart slugs are
 * lowercase with non-alphanumeric runs collapsed to "-" (e.g. "Old Pal" →
 * "old-pal"). A handful of deal tags aren't the brand's exact name, so those are
 * aliased here. An unknown slug is harmless — JSCart just shows the full shop.
 */
const BRAND_SLUG_ALIASES: Record<string, string> = {
  chocolate: "all-that-chocolate",
  bigbuzz: "the-big-buzz",
  high5: "high-5-s",
};

export function dealBrandSlug(d: Deal): string {
  const raw = (d.brandMatch?.[0] ?? d.tag)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return BRAND_SLUG_ALIASES[raw] ?? raw;
}

/** Shop URL for a deal — the JSCart menu pre-filtered to the deal's brand. */
export function dealShopHref(d: Deal): string {
  const slug = dealBrandSlug(d);
  return slug ? `/menu#view=products&brand=${slug}` : "/menu";
}

/** "Chew & Chill" and "CHEW AND CHILL" have to compare equal. */
function normalizeBrand(s: string): string {
  return s.toLowerCase().replace(/\band\b/g, "").replace(/[^a-z0-9]/g, "");
}

/**
 * Does this product belong to this deal?
 *
 * Checks TWO places, because Proteus isn't consistent:
 *   1. `brand_name` — the usual case.
 *   2. The leading segment of the product name ("Lost Farm | Gummy | …").
 *      Sub-brands live here: Lost Farm gummies carry brand_name "Kiva", so
 *      brand-only matching would miss all of them.
 *
 * Matching is exact-or-prefix. A bare `includes` would let a short tag like
 * "Find" swallow unrelated brands.
 */
export function dealMatchesProduct(
  d: Deal,
  product: { brand?: string; name?: string }
): boolean {
  const keys = [d.tag, ...(d.brandMatch ?? [])].map(normalizeBrand).filter(Boolean);
  if (!keys.length) return false;

  const candidates: string[] = [];
  if (product.brand) candidates.push(normalizeBrand(product.brand));
  // product names are formatted "Brand | Type | Detail"
  if (product.name) {
    const head = product.name.split("|")[0];
    if (head) candidates.push(normalizeBrand(head));
  }

  return candidates
    .filter(Boolean)
    .some((c) => keys.some((k) => c === k || c.startsWith(k) || k.startsWith(c)));
}

export type Category = {
  name: string;
  desc: string;
  /** Transparent category icon shared by the home rail and /shop. */
  image: string;
  /** matches the category name used by the Proteus menu */
  slug: string;
};

export const categories: Category[] = [
  {
    name: "Flower",
    desc: "Jarred eighths, ounces & singles from New York growers",
    image: "/images/categories/flower-icon.webp",
    slug: "flower",
  },
  {
    name: "Pre-Rolls",
    desc: "Singles, packs & infused — rolled and ready to spark",
    image: "/images/categories/prerolls-icon.webp",
    slug: "pre-rolls",
  },
  {
    name: "Vapes",
    desc: "510 carts, all-in-one disposables & live-resin pens",
    image: "/images/categories/vapes-icon.webp",
    slug: "vapes",
  },
  {
    name: "Edibles",
    desc: "Gummies, chocolate & drinks, precisely dosed",
    image: "/images/categories/edibles-icon.webp",
    slug: "edibles",
  },
  {
    name: "Concentrates",
    desc: "Rosin, badder, diamonds, sauce & sugar",
    image: "/images/categories/concentrate-icon.webp",
    slug: "concentrate",
  },
  {
    name: "Accessories",
    desc: "Batteries, grinders, papers, lighters & tips",
    image: "/images/categories/accessories-icon.webp",
    slug: "accessories",
  },
  {
    name: "Drinks",
    desc: "Cannabis beverages, from seltzers to sodas",
    image: "/images/categories/drinks-icon.webp",
    slug: "drinks",
  },
  {
    name: "Topicals",
    desc: "Balms, lotions & roll-ons for targeted relief",
    image: "/images/categories/topicals-icon.webp",
    slug: "topicals",
  },
  {
    name: "Tinctures",
    desc: "Sublingual drops & oils, measured to the milligram",
    image: "/images/categories/tinctures-icon.webp",
    slug: "tinctures",
  },
  {
    name: "CBD",
    desc: "CBD-forward products for everyday relief",
    image: "/images/categories/cbd-icon.webp",
    slug: "cbd",
  },
];

/**
 * JSCart's numeric category IDs (from the widget's getCategories), keyed by our
 * category slug. Used to deep-link the shop to a category: the JSCart hash uses
 * the numeric id (cat=<id>), NOT our slug. Keep in sync with shopCategories.
 */
const CATEGORY_CAT_ID: Record<string, number> = {
  flower: 8,
  "pre-rolls": 9,
  vapes: 6,
  edibles: 4,
  drinks: 13,
  concentrate: 11,
  topicals: 7,
  accessories: 15,
  tinctures: 12,
  cbd: 5,
};

/** Deep-link URL to the JSCart shop filtered to a category (by our slug). */
export function categoryMenuHref(slug: string): string {
  const id = CATEGORY_CAT_ID[slug];
  return id ? `/menu#view=products&cat=${id}` : "/menu";
}

/**
 * DEALS OF THE DAY — the strip across the top of every page (components/DealBanner).
 *
 * List one deal and it shows as a still strip. List two or more and they take
 * turns in the same strip, one every few seconds; it pauses under a finger or
 * cursor so nobody taps the wrong one. To run none, leave the list empty.
 *
 * `endsAt` is a hard stop PER DEAL: a deal is not rendered after it, and a page
 * already open when it passes drops that deal on the spot — so nothing needs to
 * be taken down by hand, and the site can never advertise a deal that has ended.
 * When the last one ends, the strip disappears. Write it with the Eastern offset
 * spelled out: -04:00 in summer (EDT), -05:00 in winter (EST). A bare
 * "2026-09-11T21:00" would be read in the VISITOR's timezone.
 *
 * `href` should be the deal's own coupon in the menu, so the tap lands on the
 * products the deal actually applies to. The number is the Proteus coupon id,
 * from https://cart.proteus420.com/highlife/api_cart_v2.cfm?action=deals.
 * Check the deal exists there before advertising it — a promotion the checkout
 * won't apply is worse than no promotion.
 *
 * `offerShort` is what phones show. Keep title + offerShort short: at 320px wide
 * a single deal line has only a few pixels to spare.
 */
export type DealOfTheDay = {
  /** product line, as a customer would say it */
  title: string;
  /** the offer in full, for wide screens */
  offer: string;
  /** the offer in brief, for phones */
  offerShort: string;
  href: string;
  /** ISO timestamp WITH offset, e.g. "2026-09-11T21:00:00-04:00" */
  endsAt: string;
  /** how the end is said aloud: "9 PM" for tonight, or name the day for a deal that runs longer, e.g. "Tue 9/22, 9 PM" */
  endsLabel: string;
};

export const dealsOfTheDay: DealOfTheDay[] = [
  {
    title: "Miss Grass Pre-Roll",
    offer: "Buy 1 Get 1",
    offerShort: "B1G1",
    // Proteus coupon #99, "Miss grass Spark pre rolls B1G1" — Miss Grass Sparks 0.4g.
    href: "/menu#view=products&coupon=99",
    // Saturday 19 September 2026, 9:00 PM Eastern.
    endsAt: "2026-09-19T21:00:00-04:00",
    endsLabel: "9 PM",
  },
  {
    title: "Grassroots",
    offer: "Buy 7g Get an 8th",
    offerShort: "7g + 8th",
    // Proteus coupon #101, "Grassroots Buy 7g Get an 8th" — Grassroots x Dark Heart
    // Moonbeam Gelato 7g, the only product on the coupon.
    href: "/menu#view=products&coupon=101",
    // Monday 21 September 2026, 9:00 PM Eastern (moved up from Tue 9/22 at the store's request).
    endsAt: "2026-09-21T21:00:00-04:00",
    endsLabel: "9 PM",
  },
];

/**
 * FEATURED DEAL — the one big picture in the homepage's "This Week's Deals" band
 * (components/Deals.tsx, picked by pickFeaturedDeal in lib/deals.ts).
 *
 * Pin a deal here by its Proteus coupon id, with an end time. Until then the band
 * shows that deal's own artwork from Proteus. After it ends — or if the deal is
 * gone from Proteus, or has no picture — the band shows the NEWEST deal in Proteus
 * that has a picture (the highest coupon id; Proteus numbers deals in the order
 * they're created), skipping any deal this file says has ended. So a new deal
 * uploaded with artwork takes over on its own.
 *
 * Set to null to always show the newest.
 */
export const featuredDeal: { coupon: number; endsAt: string } | null = {
  // Grassroots Buy 7g Get an 8th — same end as its strip entry above.
  coupon: 101,
  // Monday 21 September 2026, 9:00 PM Eastern. Only shows while coupon #101 is
  // active in Proteus — on 9/21 it had been switched off there, so the band fell
  // back to the newest deal until it's turned back on.
  endsAt: "2026-09-21T21:00:00-04:00",
};

/**
 * Shown on the homepage (components/Stats.tsx) and /about — both read this list,
 * so a change here lands on both.
 *
 * Keep it to things that are true on any given day and need no small print. A
 * fourth entry, "15% Off Your First Visit", was removed on 9 September 2026: the
 * offer was no longer being advertised, and a discount promised on the homepage
 * that a customer cannot then claim is worse than no discount at all.
 *
 * If a fourth is ever added, `.statgrid` in globals.css needs its column count
 * put back to 4 — it is set to the number of entries so no cell sits empty.
 */
export const stats = [
  { count: 100, suffix: "+", label: "Brands On Shelf" },
  { count: 100, suffix: "%", label: "Lab-Tested (NY OCM)" },
  { count: 7, suffix: "", label: "Days A Week Open" },
];

/**
 * ── VIDEO WALL (/signage/wall) ──
 * The 6 category columns across the 3-screen wall, in order left→right.
 * `screen` N shows columns [2N-2, 2N-1]:
 *   Screen 1 → Flower, Pre-Rolls · Screen 2 → Vapes, Edibles · Screen 3 → Concentrate, Tinctures
 * `slug` must match a Proteus category slug (see `categories` above). Edit freely.
 */
export const wallColumns: { slug: string; title: string }[] = [
  { slug: "flower", title: "Flower" },
  { slug: "pre-rolls", title: "Pre-Rolls" },
  { slug: "vapes", title: "Vapes" },
  { slug: "edibles", title: "Edibles" },
  { slug: "concentrate", title: "Concentrate" },
  { slug: "tinctures", title: "Tinctures" },
];

/** Seconds of scroll per product (higher = slower). Tune for readability. */
export const WALL_SECONDS_PER_ITEM = 3.2;

/**
 * ── ABOUT PAGE COPY ──
 * ✏️ REPLACE THIS WITH YOUR REAL STORY. I don't know your history, so I've
 * written something safe and true-but-generic. It will read much better in
 * your own words — why you opened, who's behind the counter, what you care
 * about. Just edit the text between the quotes.
 */
/**
 * About page copy, in the owner's own words.
 * Wrap anything in **double asterisks** to bold it.
 */
export const about = {
  headline: "About The High Life",
  paragraphs: [
    "Welcome to **The High Life**, Long Island's destination for premium cannabis at unbeatable prices. Conveniently located at **1300 Wellwood Avenue, West Babylon, NY 11704**, we're proud to serve customers from across Long Island with one of the area's largest selections of trusted New York cannabis brands.",
    "Whether you're looking for flower, pre-rolls, vapes, edibles, concentrates, or wellness products, our knowledgeable team is here to help you find the perfect product for your needs. We believe everyone deserves access to high-quality cannabis without overpaying, which is why we're committed to offering the best products at the best prices every day.",
    "At The High Life, shopping is simple, welcoming, and stress-free. Whether you're a first-time customer or a seasoned cannabis enthusiast, we're dedicated to providing exceptional service, competitive pricing, and an experience that keeps you coming back.",
    "Stop by today and discover why more Long Island customers are choosing **The High Life** — where premium cannabis meets unbeatable value.",
  ],
};

/**
 * NYS adult-use cannabis retail tax — 13% (9% state + 4% local).
 * Every product in the catalog is flagged taxable in Proteus, so this applies
 * to the whole list. Edit here if the rate ever changes.
 */
export const CANNABIS_TAX_RATE = 0.13;

/** Required NY compliance warning. Do not reword without compliance review. */
export const WARNING_TEXT =
  "Cannabis Products sold here contain THC. Do NOT consume or use if pregnant or nursing. Cannabis can impair concentration and coordination. Do not operate a vehicle or machinery under the influence of cannabis. For use only by adults 21 years of age and older. Keep out of reach of children and pets. In case of accidental ingestion or overconsumption, contact the Poison Center at 1-800-222-1222 or call 9-1-1. Please consume responsibly. If you have questions regarding safe handling and storage please ask and we will be more than happy to help. Keep out of reach of children and pets. In case of accidental ingestion or overconsumption, contact the National Poison Control Center hotline 1-800-222-1222 or call 9-1-1. Please consume responsibly. Cannabis is not recommended for use by persons who are pregnant or nursing. Concerned about your cannabis use? Text HOPENY, call 1-877-8-HOPENY, or visit oasas.ny.gov/HOPELine";
