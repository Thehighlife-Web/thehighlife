"use client";

import { useEffect } from "react";
import { store } from "@/data/site";

/**
 * Gets customers who already exist in Proteus — their ID was scanned at the
 * register on a store visit, so they have a profile with no password and often
 * no email — into that SAME account online, instead of a dead end or a second
 * account with their points split off.
 *
 * ── WHAT PROTEUS NOW DOES ITSELF (JSCart + their server, Dec 2026) ───────────
 * Create Account sends the form to validate.cfm, which looks for a profile:
 *   1. the email typed is on a passwordless store profile → JSCart emails a
 *      set-password link ("You already have an account").
 *   2. the phone or ID matches a passwordless store profile and the store can
 *      text (claim_method "sms") → JSCart texts a 6-digit code to the number on
 *      file, then puts the email + password from the form on that profile and
 *      signs them in. Points and history stay.
 *   3. a passwordless match it can't text → an error saying ask at the counter.
 *   Anything else already there (an ONLINE account, i.e. one with a password)
 *   comes back as an ordinary field error ("already exists") with no next step.
 * Cases 1 and 2 are JSCart's own screens; this leaves them alone.
 *
 * ── WHAT THIS ADDS ───────────────────────────────────────────────────────────
 * (a) After a sign-up that stops on "already have an account", a box with the
 *     RIGHT next step, chosen from what validate.cfm / register.cfm actually
 *     answered. It reads the widget's own responses as they go past (a clone —
 *     the widget's copy is untouched) and makes no requests of its own:
 *       counter   case 3 — call us / ask at the counter. NOT the forgot-password
 *                 route this used to offer: the email they typed usually isn't
 *                 on that store profile, so the reset email never arrived.
 *       email     the email already has an online account — reset its password.
 *       id        the phone or ID is on an online account under another email —
 *                 sign in with that, reset it, or ask us.
 *       generic   we saw "already" but couldn't tell which — both routes.
 * (b) Sign In and Forgot Password direct first-time online shoppers to register
 *     with their in-store email. The store can help if no email is on file.
 *
 * Kiosk: phone + birthday (Quick Checkout) signs into the same account on the
 * spot, so on /kiosk every "already have an account" case points there, and
 * (b) isn't shown.
 *
 * JSCart rebuilds its modal itself, so this re-checks on an interval and guards
 * against duplicate injection.
 */

// "already exists" in any wording. Requires an "already known" phrase so it can't
// fire on ordinary validation errors like a malformed address.
const EXISTS = /(already|exists|registered|in use|duplicate|on file)/i;
const REG_CALL = /\/webservices\/registration\/(validate|register)\.cfm/i;
const MARK = "hl-account-link";
const HINT = "hl-instore-hint";

type RegAnswer = {
  success?: boolean;
  can_claim_account?: boolean;
  duplicate_field?: string;
  claim_method?: string;
  claim_handle?: string;
  errors?: Record<string, unknown>;
  error?: string;
};
type Kind = "counter" | "email" | "id" | "generic" | "kiosk-emailed";

/** The latest sign-up answer from Proteus, and when it arrived. */
let lastAnswer: { at: number; data: RegAnswer } | null = null;

/** What the answer means for the customer; null = nothing for us to add. */
function classify(d: RegAnswer, onKiosk: boolean): Kind | null {
  if (!d || d.success) return null;
  if (d.can_claim_account) {
    // Case 1: JSCart already emailed a set-password link. On a tablet that's a
    // walk-away dead end, so offer phone + birthday as well.
    if (d.duplicate_field === "email") return onKiosk ? "kiosk-emailed" : null;
    // Case 2: JSCart's own text-a-code screens take it from here.
    if (d.claim_method === "sms" && d.claim_handle) return null;
    return "counter"; // case 3
  }
  const fields = new Set<string>();
  if (d.duplicate_field) fields.add(String(d.duplicate_field).toLowerCase());
  for (const [field, message] of Object.entries(d.errors ?? {})) {
    if (EXISTS.test(String(message))) fields.add(field.toLowerCase());
  }
  if (fields.has("email")) return "email";
  if ([...fields].some((f) => /phone|license|driver/.test(f))) return "id";
  if (fields.size || EXISTS.test(d.error ?? "")) return "generic";
  return null;
}

const COPY: Record<Kind, { title: string; body: string }> = {
  counter: {
    title: "You already have an account from the store",
    body: "We found it, but we can't connect it online automatically. Call us or ask at the counter and we'll set it up for you, with your points and order history.",
  },
  email: {
    title: "This email already has an online account",
    body: "Reset the password and you'll be back in, with your points and order history.",
  },
  id: {
    title: "Your phone number or ID is already on an online account",
    body: "It's under a different email. Sign in with that email, or reset its password. Not sure which email you used? Call us or ask at the counter.",
  },
  generic: {
    title: "Looks like you already have an account",
    body: "If you've signed up online before, reset your password. If you've only shopped in the store, call us or ask at the counter and we'll connect it.",
  },
  "kiosk-emailed": {
    title: "Want to shop right now?",
    body: "You can sign in on this screen with your phone number and birthday. No password needed.",
  },
};

export default function AccountLinkPrompt() {
  useEffect(() => {
    const onKiosk = location.pathname.startsWith("/kiosk");

    // ── read Proteus's sign-up answers as they go past ──────────────────────
    type Watched = typeof window.fetch & { __hlRegWatch?: true };
    const original = window.fetch as Watched;
    let watcher: Watched | null = null;
    if (!original.__hlRegWatch) {
      watcher = Object.assign(
        async (input: RequestInfo | URL, init?: RequestInit) => {
          const response = await original(input, init);
          try {
            const url =
              typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
            if (REG_CALL.test(url)) {
              response
                .clone()
                .json()
                .then((data: RegAnswer) => {
                  lastAnswer = { at: Date.now(), data };
                })
                .catch(() => {});
            }
          } catch {
            /* never get in the widget's way */
          }
          return response;
        },
        { __hlRegWatch: true as const },
      );
      window.fetch = watcher;
    }

    const openForgot = (email: string) => {
      window.ProteusWidget?.switchAuthTab?.("forgot");
      // The panel is re-rendered on switch, so fill after it exists.
      let tries = 0;
      const fill = () => {
        const f = document.getElementById("proteus-forgot-email") as HTMLInputElement | null;
        if (f) {
          if (email) f.value = email;
          f.focus();
          return;
        }
        if (tries++ < 20) setTimeout(fill, 100);
      };
      setTimeout(fill, 120);
    };

    const button = (label: string, onClick: () => void, quiet = false) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `${MARK}-btn${quiet ? ` ${MARK}-btn--quiet` : ""}`;
      b.textContent = label;
      b.addEventListener("click", onClick);
      return b;
    };
    const callLink = () => {
      const a = document.createElement("a");
      a.className = `${MARK}-btn${onKiosk ? "" : ` ${MARK}-btn--quiet`}`;
      a.href = `tel:${store.phoneTel}`;
      a.textContent = `Call ${store.phone}`;
      return a;
    };

    const buildBox = (kind: Kind, email: string) => {
      const box = document.createElement("div");
      box.className = MARK;
      box.dataset.kind = kind;
      const copy = onKiosk
        ? kind === "kiosk-emailed"
          ? COPY["kiosk-emailed"]
          : {
              title: "Looks like you already shop with us",
              body: "Sign in on this screen with your phone number and birthday. Same account, no password needed.",
            }
        : COPY[kind];
      const title = document.createElement("div");
      title.className = `${MARK}-title`;
      title.textContent = copy.title;
      const body = document.createElement("p");
      body.className = `${MARK}-body`;
      body.textContent = copy.body;
      const actions = document.createElement("div");
      actions.className = `${MARK}-actions`;

      if (onKiosk) {
        actions.append(button("Use my phone number →", () => window.ProteusWidget?.switchAuthTab?.("quick")));
      } else if (kind === "counter") {
        actions.append(callLink());
      } else if (kind === "email") {
        actions.append(button("Reset my password →", () => openForgot(email)));
      } else if (kind === "id") {
        actions.append(
          button("Sign in →", () => window.ProteusWidget?.switchAuthTab?.("login")),
          button("Reset password", () => openForgot(""), true),
          callLink(),
        );
      } else {
        actions.append(button("Reset my password →", () => openForgot(email)), callLink());
      }
      box.append(title, body, actions);
      return box;
    };

    /** Where the box goes: right under the error JSCart is showing. */
    const visibleExistsError = (panel: HTMLElement): HTMLElement | null => {
      const errorEls = [
        panel.querySelector("#proteus-reg-error"),
        ...Array.from(panel.querySelectorAll(".proteus-form-error")),
      ].filter(Boolean) as HTMLElement[];
      return (
        errorEls.find(
          (el) => getComputedStyle(el).display !== "none" && (el.textContent || "").trim() !== "",
        ) ?? null
      );
    };

    const checkRegister = () => {
      const panel = document.getElementById("proteus-register-panel");
      if (!panel || !panel.classList.contains("active")) return;
      const existing = panel.querySelector<HTMLElement>(`.${MARK}`);

      // What did Proteus say? Fall back to reading the error text when the answer
      // wasn't seen (e.g. a different fetch wrapper order); then only "generic".
      const fresh = lastAnswer && Date.now() - lastAnswer.at < 10 * 60 * 1000 ? lastAnswer.data : null;
      const anchor = visibleExistsError(panel);
      let kind: Kind | null = fresh ? classify(fresh, onKiosk) : null;
      if (!fresh && anchor && EXISTS.test(anchor.textContent || "")) kind = "generic";

      // Kiosk, case 1: JSCart swapped the form for its "we emailed a link" screen.
      const emailedScreen =
        kind === "kiosk-emailed"
          ? panel.querySelector<HTMLElement>("#proteus-reg-content .proteus-success-step:not(.proteus-claim-step)")
          : null;
      const where = kind === "kiosk-emailed" ? emailedScreen : anchor;

      if (!kind || !where) {
        existing?.remove(); // the error is gone (resubmitted, edited): drop the stale box
        return;
      }
      if (existing && existing.dataset.kind === kind) return;
      existing?.remove();

      const email =
        (document.getElementById("proteus-reg-email") as HTMLInputElement | null)?.value || "";
      const box = buildBox(kind, email);
      if (kind === "kiosk-emailed") where.append(box);
      else where.parentElement?.insertBefore(box, where.nextSibling);
    };

    // ── (b) the pointer on Sign In and Forgot Password (website only) ────────
    const checkHints = () => {
      if (onKiosk) return;
      for (const id of ["proteus-login-panel", "proteus-forgot-panel"]) {
        const panel = document.getElementById(id);
        if (!panel || panel.querySelector(`.${HINT}`)) continue;
        const hint = document.createElement("div");
        hint.className = HINT;
        const title = document.createElement("div");
        title.className = `${HINT}-title`;
        title.textContent = "Shopped with us in the store?";
        const body = document.createElement("p");
        body.className = `${HINT}-body`;
        const email = document.createElement("strong");
        email.textContent = "email address you gave us in store";
        body.append(
          "First time online? Select Create Account and enter the ",
          email,
          ". Check your inbox for a link to set your password and access your points and order history.",
        );
        const help = document.createElement("p");
        help.className = `${HINT}-body`;
        const phone = document.createElement("a");
        phone.href = `tel:${store.phoneTel}`;
        phone.textContent = store.phone;
        help.append(
          "Didn’t leave any contact info in store? Please call us at ",
          phone,
          " so we can link your account.",
        );
        const go = document.createElement("button");
        go.type = "button";
        go.className = `${HINT}-btn`;
        go.textContent = "Create account →";
        go.addEventListener("click", () => window.ProteusWidget?.switchAuthTab?.("register"));
        hint.append(title, body, help, go);
        panel.append(hint);
      }
    };

    const tick = () => {
      checkRegister();
      checkHints();
    };
    tick();
    const t = setInterval(tick, 600);
    return () => {
      clearInterval(t);
      if (watcher && window.fetch === watcher) window.fetch = original;
    };
  }, []);

  return null;
}
