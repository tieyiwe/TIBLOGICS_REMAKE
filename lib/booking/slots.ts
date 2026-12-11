// Pure helpers shared by the booking page (browser) and the server
// (lib/booking/availability.ts). No imports beyond types.
import type { Availability } from "./services";

/** The times offered on one date ("YYYY-MM-DD"): its exception, else its weekday's. */
export function slotsForDate(av: Pick<Availability, "week" | "dates">, dateKey: string): string[] {
  if (Object.prototype.hasOwnProperty.call(av.dates ?? {}, dateKey)) return av.dates[dateKey];
  const dow = new Date(`${dateKey}T00:00:00.000Z`).getUTCDay();
  return av.week?.[String(dow)] ?? [];
}
