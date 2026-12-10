/**
 * The holiday look on the Deals page's "Bundle Deals" (Christmas lights,
 * "Holiday Bundle Deals"): every December, through New Year's Day, by the
 * store's own date (New York). It comes down on its own on Jan 2 and goes back
 * up next Dec 1; nothing to remember.
 *
 * /deals is rendered per request, so this is checked on every page view.
 */
const NY_DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "numeric",
  day: "numeric",
});

export function isHolidaySeason(now: Date = new Date()): boolean {
  const parts = NY_DATE.formatToParts(now);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  return month === 12 || (month === 1 && day === 1);
}
