"use client";

import { useEffect } from "react";

/**
 * Store rule: a customer with an expired driver's license can't sign up.
 *
 * JSCart's sign-up form (website and kiosk alike) has a "DL Exp. Date" field
 * when the store's Proteus settings show it, but JSCart never looks at the date:
 * it only checks required fields, email, password length and age, then posts to
 * Proteus's validate.cfm / register.cfm. The profile editor's "DL Expiration"
 * box has the same gap. We can't edit the widget, so this sits in front of it.
 *
 * Both buttons run inline onclick handlers (ProteusWidget._submitRegistration,
 * ProteusWidget.saveProfile). Those fire at the target, so a capture-phase click
 * listener on the document runs first and, for an expired date, stops the click
 * before JSCart's handler ever runs. Nothing is sent to Proteus, and this makes
 * no requests of its own.
 *
 * The license is good through its expiration day (this device's clock). An empty
 * field is left to JSCart, which already refuses it when the store marks the
 * field required. The sign-up field also warns as soon as a full date is typed,
 * so the customer finds out before filling in the rest of the form.
 *
 * Front-end only: Proteus itself accepts any date, and staff still check ID.
 */

const REG_FIELD = "proteus-reg-license-exp";
const REG_SUBMIT = "proteus-reg-submit";
const PROFILE_SAVE = "proteus-editprofile-save";
const PROFILE_FIELD = '#proteus-editprofile-form [name="licenseExp"]';
const PROFILE_ERROR = "proteus-editprofile-error";
/** On the error lines we add, so we only ever remove our own. */
const MARK = "data-hl-dl-exp";

const FORMAT_MSG = "Enter the expiration date as MM/DD/YYYY.";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * MM/DD/YYYY (what JSCart's formatter produces; 1-digit month/day accepted) or
 * YYYY-MM-DD (in case Proteus hands the profile one back that way). Null unless
 * it is a real calendar date, so 02/31/2027 is refused.
 */
function parseExpiry(value: string): Date | null {
  const v = value.trim();
  let y: number, mo: number, d: number;
  let m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    [mo, d, y] = [+m[1], +m[2], +m[3]];
  } else if ((m = v.match(/^(\d{4})-(\d{2})-(\d{2})/))) {
    [y, mo, d] = [+m[1], +m[2], +m[3]];
  } else {
    return null;
  }
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date;
}

/**
 * The message to show, or null when the date may go through. `strict`: an
 * unreadable date is an error too (the sign-up field, which JSCart formats as it
 * is typed). The profile box isn't formatted, so there only a readable, expired
 * date stops the save; anything else is left to Proteus as before.
 */
function checkExpiry(value: string, strict: boolean): string | null {
  if (!value.trim()) return null;
  const exp = parseExpiry(value);
  if (!exp) return strict ? FORMAT_MSG : null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (exp >= today) return null;
  const when = `${pad(exp.getMonth() + 1)}/${pad(exp.getDate())}/${exp.getFullYear()}`;
  return `This license expired on ${when}. An expired ID can't be used — please use a current, valid ID.`;
}

function clearFieldError(input: HTMLElement): void {
  const group = input.closest(".proteus-form-group");
  if (!group) return;
  for (const el of Array.from(group.querySelectorAll(`[${MARK}]`))) el.remove();
  // Leave the red outline if JSCart has its own error on this field.
  if (!group.querySelector(".proteus-form-error")) group.classList.remove("has-error");
}

/** Same look as JSCart's own field errors (its showFieldError). */
function showFieldError(input: HTMLElement, message: string): void {
  clearFieldError(input);
  const group = input.closest(".proteus-form-group");
  if (!group) return;
  group.classList.add("has-error");
  const line = document.createElement("div");
  line.className = "proteus-form-error";
  line.setAttribute(MARK, "");
  line.setAttribute("role", "alert");
  line.textContent = message;
  group.append(line);
}

function stop(e: Event): void {
  e.preventDefault();
  e.stopImmediatePropagation();
}

export default function LicenseExpiryGuard() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (!target?.closest) return;

      if (target.closest(`#${REG_SUBMIT}`)) {
        const input = document.getElementById(REG_FIELD) as HTMLInputElement | null;
        const msg = input ? checkExpiry(input.value, true) : null;
        if (!input || !msg) return;
        stop(e);
        showFieldError(input, msg);
        input.scrollIntoView({ block: "center", behavior: "smooth" });
        input.focus({ preventScroll: true });
        return;
      }

      if (target.closest(`#${PROFILE_SAVE}`)) {
        const input = document.querySelector<HTMLInputElement>(PROFILE_FIELD);
        const msg = input ? checkExpiry(input.value, false) : null;
        if (!input || !msg) return;
        stop(e);
        const box = document.getElementById(PROFILE_ERROR);
        if (box) {
          box.textContent = msg;
          box.style.display = "block";
        }
        input.scrollIntoView({ block: "center", behavior: "smooth" });
        input.focus({ preventScroll: true });
      }
    };

    // Bubble phase: JSCart's own listener on the field has already put the
    // slashes in by the time this reads the value.
    const onInput = (e: Event) => {
      const input = e.target as HTMLInputElement | null;
      if (input?.id !== REG_FIELD) return;
      const msg = input.value.trim().length >= 10 ? checkExpiry(input.value, true) : null;
      if (msg) showFieldError(input, msg);
      else clearFieldError(input);
    };

    document.addEventListener("click", onClick, true);
    document.addEventListener("input", onInput);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("input", onInput);
      for (const el of Array.from(document.querySelectorAll(`[${MARK}]`))) {
        const group = el.closest(".proteus-form-group");
        el.remove();
        if (group && !group.querySelector(".proteus-form-error")) group.classList.remove("has-error");
      }
    };
  }, []);

  return null;
}
