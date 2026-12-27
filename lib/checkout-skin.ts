/**
 * The dark High Life skin for Proteus's hosted checkout pages.
 *
 * Served at /stylesheets/proteus-shop-custom.css by
 * app/stylesheets/proteus-shop-custom.css/route.ts, only while the stock-Proteus
 * switch in data/proteus-stock.ts is OFF. It lived in public/ until a live check
 * showed Netlify serves public/ files before any Next routing, so it could not
 * obey the switch there.
 *
 * Edit the CSS freely, with two rules: no backtick characters, and no dollar sign
 * followed by an opening brace. Either would end or break this template string.
 * String.raw keeps backslashes exactly as written.
 */
const SKIN = String.raw`@import url("https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&display=swap");

/* ════════════════════════════════════════════════════════════════════════════
   THE HIGH LIFE — skin for Proteus's hosted checkout
   ════════════════════════════════════════════════════════════════════════════

   Proteus's checkout pages (sign-in, contact details, order summary, payment)
   are served by Proteus, not by this site — but every one of them loads THIS
   file, from this exact URL:

       https://thehighlifeny.com/stylesheets/proteus-shop-custom.css

   on both hosts (cart.proteus420.com/highlife and cart.thehighlifeny.com). It
   404'd for months; Proteus built the slot, nobody filled it. Filling it is how
   the checkout gets our look without Proteus doing anything.

   Customers were leaving a black-and-green shop for a plain white page at the
   exact moment they decide whether to trust us with an order. This closes that.

   ── HOW IT WINS ───────────────────────────────────────────────────────────────
   This file loads THIRD. Eleven Proteus stylesheets load after it, and their own
   custom file (cart.proteus420.com/.../proteus-shop-custom.css) marks almost
   every rule !important — so a normal rule here loses every tie.

   So every rule is !important (which also beats Proteus's inline style=""),
   and prefixed 'html body' for an extra (0,0,2) of specificity — enough to
   outrank their rules outright rather than relying on load order, where this
   file would lose.

   Inside the checkout cards, rules are written 'html body :is(C) <thing>',
   where C is the list of card wrappers. :is() takes its most specific argument
   — (0,2,0) — which puts every deliberate style at (0,3,2) or above, strictly
   over the SAFETY NET at (0,2,2). Don't shorten a selector to drop the :is(C)
   half: it would still apply, but lose to the net, and quietly render wrong.

   ── WHAT IT DOES NOT TOUCH ────────────────────────────────────────────────────
   Colour, type, borders and backgrounds only. No widths, grids, display, order
   or position (two deliberate exceptions: the broken placeholder logo, and
   GreenCard's Pay button and logo — see GREENCARD at the end). Proteus's
   own rules still decide the layout, including on the kiosk tablet and phones —
   so this can make the checkout look wrong, but it cannot stop anyone paying.

   ── IF SOMETHING LOOKS BROKEN ─────────────────────────────────────────────────
   Deleting this file restores Proteus's default look on the next deploy. It is
   purely additive.

   Tokens mirror app/globals.css :root — keep them in step if the brand changes.
   ════════════════════════════════════════════════════════════════════════════ */

:root {
  --hl-bg: #08090a;
  --hl-bg-2: #0e110f;
  --hl-panel: #101512;
  --hl-panel-2: #151b17;
  /* Same rule as globals.css: --hl-buy is only for the buttons that move an order
     along (Proceed to Payment, Complete Order); everything else is deep green or
     white. Red is only the discount tag and errors. */
  --hl-buy: #2ea8ff;
  --hl-on-buy: #08120b;
  --hl-brand: #14402a;
  --hl-brand-line: rgba(120, 190, 150, 0.35);
  --hl-white: #f3f7f1;
  --hl-muted: #a9b0a0;
  --hl-line: rgba(243, 247, 241, 0.09);
  --hl-line-2: rgba(243, 247, 241, 0.16);
  --hl-groovy: "Baloo 2", "Arial Rounded MT Bold", ui-rounded, system-ui, sans-serif;
  --hl-body: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}

/* Native controls (radio buttons, scrollbars, date pickers) render dark too. */
html {
  color-scheme: dark !important;
  accent-color: #4f9a74 !important;
}

/* ── PAGE ─────────────────────────────────────────────────────────────────── */
/* Proteus's template has TWO <body> tags (the second is #jqueryBody), and
   nests its content in #proteusjscartcontent and main.container-fluid. Each one
   paints its own light grey, so all of them need the ground. */
html body,
html body #jqueryBody,
html body #proteusjscartcontent,
html body main.container-fluid,
html body .minimal-checkout,
html body .modern-checkout-wrapper,
html body .modern-auth-wrapper {
  background: var(--hl-bg) !important;
  background-color: var(--hl-bg) !important;
  color: var(--hl-white) !important;
  font-family: var(--hl-body) !important;
}

/* ── TOP BAR ──────────────────────────────────────────────────────────────── */
/* Proteus writes this bar's colour INLINE, from an account setting:
       <nav class="navbar" style="background-color:#4b4b4b!important;">
   An inline !important declaration outranks every stylesheet rule — there is no
   selector strong enough, so 'background' below simply loses to it.

   The way round: an INSET box-shadow is painted above an element's background
   but below its content. Proteus sets no shadow inline, so this one applies —
   black covers the grey, and the logo and links render on top untouched. No
   position or layout change, unlike a ::before overlay.

   (The real fix is changing the header colour in Proteus's settings; this makes
   it not matter.) */
html body nav.navbar {
  background: var(--hl-bg) !important;
  box-shadow: inset 0 0 0 100vmax var(--hl-bg) !important;
  border-bottom: 1px solid var(--hl-line) !important;
}
/* The top-bar menu is removed — both links are Proteus template links, and
   neither works for us:
     Home            -> https://yourdomain.com/    unfilled placeholder; errors
     Online Ordering -> https://thehighlifeny.com/ the homepage — and on the
                        kiosk it drops the customer out of kiosk mode
   The way back is "Continue Shopping", which lives elsewhere on the page and is
   untouched.

   Targeted by #navbars and by the aria-controls that ties the ☰ button to that
   same menu — both unique on the page — so this can't catch anything else.
   The ☰ button has to go too: on narrow screens (the kiosk, phones) Bootstrap
   folds these links behind it, and leaving it would hand customers a button
   that opens an empty menu.

   ID specificity is what beats Bootstrap's own
     .navbar-expand-md .navbar-collapse { display: flex !important }
   so don't reduce #navbars to a class. */
html body nav.navbar #navbars,
html body nav.navbar .navbar-toggler[aria-controls="navbars"] {
  display: none !important;
}

/* The logo slot holds Proteus's unfilled template placeholder:
       <a class="navbar-brand" href="https://yourdomain.com/">
         <img src="https://yourdomain.com/wp-content/uploads/2022/10/VHSlogo@2x.png">
   — a broken image, and a link to a site that doesn't exist.

   Hide the dead image, paint ours in, and make the dead link unclickable so a
   customer at checkout can't tap through to a placeholder domain.

   Every rule keys off "yourdomain.com", so it heals itself: set the real logo
   and site URL in Proteus and these stop applying, and theirs takes over. */
html body a.navbar-brand img[src*="yourdomain.com"] {
  display: none !important;
}
html body a.navbar-brand[href*="yourdomain.com"] {
  pointer-events: none !important;
  cursor: default !important;
}
html body a.navbar-brand:has(img[src*="yourdomain.com"]) {
  display: inline-block !important;
  width: 150px !important;
  height: 46px !important;
  margin-left: 20px !important;
  background: url("/images/logo.webp") left center / contain no-repeat !important;
}

/* ── SHOP NAV STRIP (location / search / account / cart) ──────────────────── */
html body #shop_topnav,
html body .shop-categories {
  background: transparent !important;
  color: var(--hl-muted) !important;
}
html body #shop_topnav .menu-link,
html body #shop_topnav .menu-text,
html body #shop_topnav a {
  color: var(--hl-muted) !important;
}
html body #shop_topnav a:hover {
  color: var(--hl-white) !important;
  text-decoration: underline !important;
}
html body #shop_topnav .form-control {
  background: var(--hl-bg-2) !important;
  border: 1px solid var(--hl-line-2) !important;
  color: var(--hl-white) !important;
}
html body #scquantity,
html body .scquantity {
  background: var(--hl-brand) !important;
  color: #fff !important;
}

/* ── CARDS ────────────────────────────────────────────────────────────────── */
/* Four wrappers — one per layout Proteus uses. Referred to as C below:
     .minimal-checkout .checkout-content          sign-in, contact details
     .modern-checkout-wrapper .checkout-container one of Proteus's layouts
     .checkout-column.left                        order summary + payment
     .checkout-container .checkout-box            contact details, empty cart */
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) {
  background: var(--hl-panel) !important;
  border: 1px solid var(--hl-line-2) !important;
  border-radius: 16px !important;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45) !important;
  color: var(--hl-white) !important;
}
/* The plain checkout-container around a checkout-box paints white on some
   pages; the box is the card, so let the page show through the container. */
html body .checkout-container {
  background: transparent !important;
  box-shadow: none !important;
}

/* ── SAFETY NET ───────────────────────────────────────────────────────────── */
/* Every descendant of a card: light text AND a see-through background, set
   TOGETHER, so the dark card always shows behind light text.

   Why both, and why together: a first draft lightened text only. Proteus's grey
   panels — the customer's name, the "your cell phone will be used…" note, and
   the NO-RETURNS NOTICE — carry no class we can name, so they kept their light
   grey background and measured 1.01:1 contrast. Invisible. On a dark theme that
   is the failure that matters: unreadable text on a page taking an order, and
   in this case a legal notice. Setting the background here too makes that
   pairing impossible. Anything that should stand out (buttons, the active tab,
   inputs, the discount tag) is restored explicitly below.

   -webkit-text-fill-color: one Proteus layout draws headings as gradient-
   clipped TRANSPARENT text. With the gradient cleared here, that text would
   vanish unless its fill follows the colour. */
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) * {
  color: var(--hl-white) !important;
  -webkit-text-fill-color: currentColor !important;
  background-color: transparent !important;
  background-image: none !important;
  border-color: var(--hl-line) !important;
}

/* ── HEADINGS ─────────────────────────────────────────────────────────────── */
/* "Welcome Back", "Checkout", "Order Summary", "Payment Method" */
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) :is(.checkout-header h1, .section-header) {
  font-family: var(--hl-groovy) !important;
  font-weight: 800 !important;
  letter-spacing: 0.005em !important;
  color: var(--hl-white) !important;
}
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) .checkout-header p {
  color: var(--hl-muted) !important;
  opacity: 1 !important;
}
/* Proteus's blue-gradient header: the net already cleared its background; this
   is the sheen overlay drawn on top of it. */
html body .modern-checkout-wrapper .checkout-header::before {
  display: none !important;
}
/* Their bright green rule under section headings, quieter. */
html body :is(.checkout-column.left) .section-header {
  border-bottom: 2px solid var(--hl-brand-line) !important;
}
/* "👤 Contact Information" */
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) .section-title {
  border-bottom: 1px solid var(--hl-line-2) !important;
}
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) :is(.section-title i, .checkout-header i) {
  color: var(--hl-white) !important;
}

/* ── INFO PANELS ──────────────────────────────────────────────────────────── */
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) .info-box {
  background-color: rgba(243, 247, 241, 0.045) !important;
  border: 1px solid var(--hl-line-2) !important;
  color: var(--hl-muted) !important;
}
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) .info-box * {
  color: var(--hl-muted) !important;
}
/* "Discounts and payments will be applied at the counter." */
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) .discountdisclaimer {
  color: var(--hl-muted) !important;
}

/* ── FORM FIELDS ──────────────────────────────────────────────────────────── */
/* Proteus wraps each label+input in a .field with a 1px border drawn WHITE —
   invisible on its white card. The safety net recolours every border to a faint
   line, which exposed a box around every label that Proteus never meant to show.
   The net can't tell a light-grey border meant to be seen from a white one meant
   to disappear, so this one is put back by name. */
html body :is(.minimal-checkout .checkout-content) .field {
  border-color: transparent !important;
}
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box)
  :is(input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]), select, textarea) {
  background-color: var(--hl-bg-2) !important;
  border: 1px solid var(--hl-line-2) !important;
  color: var(--hl-white) !important;
  -webkit-text-fill-color: var(--hl-white) !important;
}
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box)
  :is(input, select, textarea):focus {
  border-color: var(--hl-white) !important;
  box-shadow: 0 0 0 3px rgba(243, 247, 241, 0.16) !important;
  outline: none !important;
}
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) :is(input, textarea)::placeholder {
  color: rgba(169, 176, 160, 0.65) !important;
  -webkit-text-fill-color: rgba(169, 176, 160, 0.65) !important;
}

/* ── SIGN-IN TABS ─────────────────────────────────────────────────────────── */
html body :is(.minimal-checkout .checkout-content) .auth-pill {
  border: 1px solid var(--hl-line-2) !important;
  color: var(--hl-muted) !important;
}
html body :is(.minimal-checkout .checkout-content) .auth-pill:hover {
  border-color: var(--hl-brand-line) !important;
  background-color: rgba(30, 122, 71, 0.14) !important;
  color: var(--hl-white) !important;
}
html body :is(.minimal-checkout .checkout-content) .auth-pill.active {
  background-color: var(--hl-brand) !important;
  border-color: var(--hl-brand-line) !important;
  color: #fff !important;
  font-weight: 700 !important;
}

/* ── BUTTONS ──────────────────────────────────────────────────────────────── */
/* "Proceed to Payment", "Complete Order" — the shop's buying blue. "Quick Login"
   has the same class; it gets the deep green further down. */
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) :is(.btn-submit, .btn-primary, .button) {
  background-color: var(--hl-buy) !important;
  border: 0 !important;
  border-radius: 10px !important;
  color: var(--hl-on-buy) !important;
  font-family: var(--hl-body) !important;
  font-weight: 700 !important;
  letter-spacing: 0 !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28) !important;
}
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) :is(.btn-submit, .btn-primary, .button) * {
  color: var(--hl-on-buy) !important;
}
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) :is(.btn-submit, .btn-primary, .button):hover {
  background-color: #55b9ff !important;
}
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box) :is(.btn-submit, .btn-primary, .button):focus-visible {
  outline: 2px solid var(--hl-white) !important;
  outline-offset: 3px !important;
}

/* The card with the sign-in tabs in it is the sign-in step: its button isn't a
   buying one, so it's deep green like Sign In on the site. */
html body .minimal-checkout .checkout-content:has(.auth-pill) :is(.btn-submit, .btn-primary, .button) {
  background-color: var(--hl-brand) !important;
  border: 1px solid var(--hl-brand-line) !important;
  color: #fff !important;
}
html body .minimal-checkout .checkout-content:has(.auth-pill) :is(.btn-submit, .btn-primary, .button) * {
  color: #fff !important;
}
html body .minimal-checkout .checkout-content:has(.auth-pill) :is(.btn-submit, .btn-primary, .button):hover {
  background-color: #1d5a3c !important;
}

/* ── ORDER SUMMARY TABLE ──────────────────────────────────────────────────── */
html body :is(.checkout-column.left) .order-review-table thead th {
  background-color: var(--hl-bg-2) !important;
  color: var(--hl-muted) !important;
  border-bottom: 1px solid var(--hl-line-2) !important;
}
html body :is(.checkout-column.left) .order-review-table td.checkouttext_bottom {
  background-color: var(--hl-panel-2) !important;
}
/* Prices: white for what they pay, muted and struck through for what it was. */
html body :is(.checkout-column.left) .order-review-table :is(td.checkoutlinetotal, .price-sale) {
  color: var(--hl-white) !important;
  font-weight: 700 !important;
}
html body :is(.checkout-column.left) .order-review-table .price-original {
  color: var(--hl-muted) !important;
  opacity: 0.75 !important;
  text-decoration: line-through !important;
}
/* The discount tag under a line item ("15% off"). Proteus draws a grey pill,
   which on the dark card reads as a smudge — make it the shop's red "% OFF"
   badge instead. */
html body :is(.checkout-column.left) .order-review-table :is(.badge, .deal-card-discount) {
  background-color: #d32f2f !important;
  border: 0 !important;
  color: #fff !important;
}
html body :is(.checkout-column.left) .order-review-table :is(.badge, .deal-card-discount) * {
  color: #fff !important;
}

/* ── LINKS ────────────────────────────────────────────────────────────────── */
html body :is(.minimal-checkout .checkout-content,
              .modern-checkout-wrapper .checkout-container,
              .checkout-column.left,
              .checkout-container .checkout-box)
  a:not(.btn-submit):not(.btn-primary):not(.button):not(.auth-pill) {
  color: var(--hl-white) !important;
  text-decoration: underline !important;
  text-underline-offset: 3px !important;
}
html body #continue_shop,
html body #continue_shop * {
  color: var(--hl-white) !important;
}

/* ── NOTES ────────────────────────────────────────────────────────────────── */
/* Where the site asks online shoppers to put their pickup time. */
html body :is(.checkout-column.left) .notes-section {
  border-top-color: var(--hl-line-2) !important;
}

/* ── "OTHER CUSTOMERS ALSO PURCHASED" ─────────────────────────────────────── */
/* Sits outside the card, so the safety net doesn't reach it — and Proteus
   paints these as white cards. Styled explicitly so they don't glare. */
html body .container > h4.relateditemstitle {
  color: var(--hl-white) !important;
  font-family: var(--hl-groovy) !important;
  border-bottom-color: var(--hl-brand-line) !important;
}
html body .container .row .relatedproducts {
  background: var(--hl-panel) !important;
  border: 1px solid var(--hl-line-2) !important;
}
html body .container .row .relatedproducts a:not(.product-image) {
  color: var(--hl-white) !important;
}
html body .container .row .relatedproducts span:not(.related-price) {
  color: var(--hl-muted) !important;
}
html body .container .row .relatedproducts .related-price {
  color: var(--hl-white) !important;
}
`;

/* ── GREENCARD ───────────────────────────────────────────────────────────────
 * The bank-payment option: a radio button, GreenCard's logo, a "What is GreenCard?"
 * link and a plain "Pay $48.03" button that opens GreenCard's window. The SAFETY
 * NET above cleared that button's own colour, leaving a faint outline customers
 * didn't take for a button, and the logo's black "card" on a near-black page.
 *
 * WRITTEN WITHOUT SEEING THE PAGE'S HTML: it needs a real cart. A customer's
 * screenshot (Dec 27, 2026) showed that Pay takes the net's outline (so it is on the
 * page itself, not in an iframe), isn't an <a> or <input>, and has none of the classes
 * in BUTTONS. So it's found by name OR by place, and if both miss, the last rule
 * still makes it a solid deep-green button. Once someone has the real HTML, replace
 * all of this with its actual id or class.
 *
 * No "display" is ever set on it: the page may hide the button until it's needed.
 * Built with TypeScript, not in the raw string, because each rule repeats the list.
 */
const CARDS = `html body :is(.minimal-checkout .checkout-content, .modern-checkout-wrapper .checkout-container, .checkout-column.left, .checkout-container .checkout-box)`;
/** Anything whose id or class says GreenCard, however it's spelled. */
const NAMED = `:is(${["greencard", "green-card", "green_card"].flatMap((n) => [`[id*="${n}" i]`, `[class*="${n}" i]`]).join(", ")})`;
/** Things that act as a button. A div only counts when it's nothing but the button. */
const BUTTON = `:is(button, [role="button"], :is(div, span)[onclick*="pay" i]:not(:has(input, button, img)))`;
/** Buttons that already have a look, or shouldn't get one. */
const NOT_PAY = `:not(.btn-submit):not(.btn-primary):not(.button):not(.btn-close):not(.close):not([class*="remove" i])`;
const RADIO = `input[type="radio"]`;
const ARROW = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%2308120b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2 8h12M9 3l5 5-5 5'/%3E%3C/svg%3E")`;

// :is() skips any line a browser doesn't understand (:has() is from 2023) and keeps the rest.
const PAY = `${CARDS} :is(
  ${NAMED} ${BUTTON},
  ${BUTTON}${NAMED},
  button[onclick*="greencard" i],
  :is(div, span)${NAMED}:is([id*="btn" i], [class*="btn" i], [id*="button" i], [class*="button" i]):not(:has(*)),
  .checkout-column.left :has(> ${RADIO}):has(img, svg) ${BUTTON}${NOT_PAY},
  .checkout-column.left :has(> * > ${RADIO}):has(img, svg) ${BUTTON}${NOT_PAY},
  .checkout-column.left :has(> * > * > ${RADIO}):has(img, svg) ${BUTTON}${NOT_PAY}
):not(:disabled):not([aria-disabled="true"]):not([role="dialog"] *, [class*="modal" i] *, [id*="modal" i] *)`;

const GREENCARD = `
/* ── GREENCARD ────────────────────────────────────────────────────────────── */
/* Last resort: any other plain button beside the order is at least a button. */
html body .checkout-column.left button${NOT_PAY} {
  background-color: var(--hl-brand) !important;
  border: 1px solid var(--hl-brand-line) !important;
  color: #fff !important;
  font-weight: 700 !important;
}
/* Pay moves the order along, so it's the buying blue. Its own words are "Pay $48.03";
   ::after finishes the sentence, and ::before is the instruction above it (the
   margin holds its place). */
${PAY} {
  position: relative !important;
  overflow: visible !important;
  box-sizing: border-box !important;
  width: min(360px, 74vw) !important;
  max-width: 100% !important;
  height: auto !important;
  min-height: 50px !important;
  margin: 46px 0 6px !important;
  padding: 13px 44px 13px 20px !important;
  background: var(--hl-buy) ${ARROW} no-repeat right 18px center / 16px 16px !important;
  border: 0 !important;
  border-radius: 10px !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28) !important;
  color: var(--hl-on-buy) !important;
  cursor: pointer !important;
  font-family: var(--hl-body) !important;
  font-size: 16px !important;
  font-weight: 700 !important;
  line-height: 1.4 !important;
  text-align: left !important;
  white-space: normal !important;
}
${PAY} * {
  color: var(--hl-on-buy) !important;
}
${PAY}::after {
  content: " with GreenCard";
}
${PAY}::before {
  content: "To continue checkout, press Pay below.";
  position: absolute;
  bottom: calc(100% + 10px);
  left: 0;
  right: 0;
  color: var(--hl-white);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
  cursor: default;
}
@media (max-width: 520px) {
  ${PAY} {
    width: 70vw !important;
    padding: 14px 36px 14px 16px !important;
    background-position: right 14px center !important;
    font-size: 15px !important;
  }
}
${PAY}:hover {
  background-color: #55b9ff !important;
}
${PAY}:focus-visible {
  outline: 2px solid var(--hl-white) !important;
  outline-offset: 3px !important;
}
/* "What is GreenCard?" is a side note: a quiet link, not a second button. */
${CARDS} :is(
  ${NAMED} a,
  a[href*="greencard" i],
  .checkout-column.left :has(> ${RADIO}):has(img, svg) a,
  .checkout-column.left :has(> * > ${RADIO}):has(img, svg) a
):not(.btn-submit):not(.btn-primary):not(.button):not(.order-review-table *) {
  border: 0 !important;
  padding: 0 !important;
  color: var(--hl-muted) !important;
  font-size: 13px !important;
  font-weight: 500 !important;
}
/* Payment logos are drawn for a white page: "greencard" is half black. */
${CARDS} :is(
  img[src*="greencard" i],
  img[alt*="greencard" i],
  ${NAMED} :is(img, svg),
  .checkout-column.left :has(> ${RADIO}) :is(img, svg),
  .checkout-column.left :has(> ${RADIO}) + * :is(img, svg),
  .checkout-column.left :has(> * > ${RADIO}) :is(img, svg)
):not(.order-review-table *) {
  background-color: #fff !important;
  border-radius: 8px !important;
  box-sizing: content-box !important;
  width: auto !important;
  height: 26px !important;
  padding: 6px 10px !important;
}
`;

export const CHECKOUT_SKIN_CSS = SKIN + GREENCARD;
