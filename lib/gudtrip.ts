// The event is in West Babylon. Explicit offsets keep it on Eastern time
// even if the visitor's phone (or the build server) uses a different zone.
export const gudtripStarts = Date.parse("2026-12-31T15:00:00-05:00");
export const gudtripEnds = Date.parse("2026-12-31T18:00:00-05:00");

export function gudtripPhase(age: string | undefined, now: number) {
  if (age !== "ok" || now >= gudtripEnds) return null;
  return now < gudtripStarts ? "upcoming" : "live";
}
