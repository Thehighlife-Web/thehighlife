import { hoursNow } from "@/data/site";

/**
 * Server-rendered. "Today" is highlighted purely by CSS, matched against the
 * `data-today` attribute the boot script sets on <html> using the STORE's
 * timezone. No client JS, no hydration mismatch, no flash.
 *
 * hoursNow() swaps in a holiday's hours for that day (specialHours in data/site.ts).
 */
export default function Hours() {
  return (
    <div className="hours reveal">
      {hoursNow().map((h) => (
        <div className="hr" key={h.day}>
          <span className="d">{h.day}</span>
          <span>
            {h.note && <em className="hr-note">{h.note}</em>}
            {h.label}
          </span>
        </div>
      ))}
    </div>
  );
}
