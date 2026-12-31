import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { gudtripPhase } from "../lib/gudtrip.ts";

test("no event until age confirmation is complete", () => {
  for (const age of [undefined, "entering", "denied", ""]) {
    assert.equal(gudtripPhase(age, Date.parse("2026-12-31T21:00:00Z")), null);
  }
});

test("advertise in advance, switch to live at 3 PM, remove at exactly 6 PM New York time", () => {
  const phase = iso => gudtripPhase("ok", Date.parse(iso));
  assert.equal(phase("2026-12-30T20:00:00-05:00"), "upcoming");
  assert.equal(phase("2026-12-31T19:59:59.999Z"), "upcoming");
  assert.equal(phase("2026-12-31T20:00:00Z"), "live");
  assert.equal(phase("2026-12-31T22:59:59.999Z"), "live");
  assert.equal(phase("2026-12-31T23:00:00Z"), null);
  assert.equal(phase("2027-12-31T20:00:00Z"), null);
});

test("calendar event has an unambiguous window and 21+ in-store location", () => {
  const eventCalendar = readFileSync(new URL("../public/events/Gudtrip-Dec-31.ics", import.meta.url), "utf8");
  const entries = eventCalendar.split("\r\n");
  assert.ok(entries.includes("DTSTART:20261231T200000Z"));
  assert.ok(entries.includes("DTEND:20261231T230000Z"));
  assert.ok(entries.some(line => line.startsWith("LOCATION:1300 N Wellwood Ave")));
  assert.match(eventCalendar, /In store only. Ages 21\+/);
  assert.ok(entries.every(line => Buffer.byteLength(line) <= 75));
});

test("both original responsive WebPs exist at their declared dimensions", () => {
  for (const [size, width, height] of [["desktop",1920,320], ["mobile",1080,432]]) {
    const img = readFileSync(new URL(`../public/images/events/gudtrip-dec31-${size}.webp`, import.meta.url));
    assert.equal(img.toString("ascii", 8, 16), "WEBPVP8X");
    assert.equal(img.readUIntLE(24, 3) + 1, width);
    assert.equal(img.readUIntLE(27, 3) + 1, height);
  }
});
