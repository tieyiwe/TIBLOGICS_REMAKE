import prisma from "@/lib/prisma";
import { nowInEt, slotMinutes } from "@/lib/booking/past-slot";
import {
  DEFAULT_AVAIL_DAYS,
  DEFAULT_AVAIL_SLOTS,
  type Availability,
} from "@/lib/booking/services";

/**
 * The days and times the site currently offers, as configured in
 * admin_pro/appointments/availability.
 *
 * Read by both GET /api/appointments/availability (which the form calls) and
 * the write-time check in POST /api/appointments, so the two cannot disagree.
 */
const SLOT_RE = /^\d{1,2}:\d{2}\s?(AM|PM)$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** "9:00 AM" and friends, cleaned, unique, in time order. */
export function cleanSlots(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out = [
    ...new Set(
      input
        .filter((s): s is string => typeof s === "string")
        .map((s) => s.trim().replace(/\s+/g, " ").replace(/^0(\d):/, "$1:").replace(/(am|pm)$/i, (x) => x.toUpperCase()).replace(/(\d)(AM|PM)$/, "$1 $2"))
        .filter((s) => SLOT_RE.test(s) && !Number.isNaN(slotMinutes(s)) && Number(s.split(":")[0]) >= 1 && Number(s.split(":")[0]) <= 12),
    ),
  ];
  return out.sort((x, y) => slotMinutes(x) - slotMinutes(y)).slice(0, 48);
}

/** A weekday plan: keys "0" … "6" with their times (days without times are left out). */
export function cleanWeek(input: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!input || typeof input !== "object") return out;
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (!/^[0-6]$/.test(k)) continue;
    const slots = cleanSlots(v);
    if (slots.length) out[k] = slots;
  }
  return out;
}

/** Date exceptions from today on (New York): "YYYY-MM-DD" → times ([] = closed). At most 366. */
export function cleanDates(input: unknown, today = nowInEt().dateKey): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!input || typeof input !== "object") return out;
  for (const [k, v] of Object.entries(input as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))) {
    if (!DATE_RE.test(k) || k < today || Number.isNaN(Date.parse(`${k}T00:00:00Z`))) continue;
    out[k] = cleanSlots(v);
    if (Object.keys(out).length >= 366) break;
  }
  return out;
}

function parseJson(v: string | undefined): unknown {
  if (!v) return null;
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
}

/** The weekday plan and its days and times, from the stored settings. */
export function buildAvailability(week: Record<string, string[]>, dates: Record<string, string[]>): Availability {
  const days = Object.keys(week).map(Number).sort();
  const slots = cleanSlots(Object.values(week).flat());
  return { days, slots, week, dates };
}

/**
 * The days and times the site currently offers, as configured in
 * admin_pro/appointments/availability: a plan per weekday (avail_week) and
 * date exceptions (avail_dates). Older sites kept one list of days and one of
 * times (avail_days, avail_slots): that is read as the same times every day.
 *
 * Read by GET /api/appointments/availability (the booking form), GET
 * /api/appointments/available (one date's free times) and the write-time
 * check in POST /api/appointments, so they cannot disagree.
 */
export async function getAvailability(): Promise<Availability> {
  try {
    const rows = await prisma.adminSettings.findMany({
      where: { key: { in: ["avail_days", "avail_slots", "avail_week", "avail_dates"] } },
      select: { key: true, value: true },
    });
    const byKey = new Map(rows.map((r) => [r.key, r.value]));
    let week = cleanWeek(parseJson(byKey.get("avail_week")));
    if (!Object.keys(week).length) {
      const daysRaw = byKey.get("avail_days");
      const slotsRaw = byKey.get("avail_slots");
      const days = daysRaw ? daysRaw.split(",").map((d) => Number(d.trim())).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : DEFAULT_AVAIL_DAYS;
      const slots = slotsRaw ? cleanSlots(slotsRaw.split(",")) : DEFAULT_AVAIL_SLOTS;
      // An empty saved value would close booking entirely and read as a bug
      // rather than a decision; fall back instead.
      week = Object.fromEntries((days.length ? days : DEFAULT_AVAIL_DAYS).map((d) => [String(d), slots.length ? slots : DEFAULT_AVAIL_SLOTS]));
    }
    return buildAvailability(week, cleanDates(parseJson(byKey.get("avail_dates"))));
  } catch {
    return buildAvailability(Object.fromEntries(DEFAULT_AVAIL_DAYS.map((d) => [String(d), DEFAULT_AVAIL_SLOTS])), {});
  }
}

export { slotsForDate } from "./slots";

/** Slot times are always quoted in ET, whoever is booking. */
export const BOOKING_TIMEZONE = "America/New_York";

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Turn a submitted date into the instant this codebase stores bookings at:
 * UTC midnight of the chosen calendar day.
 *
 * `available` and `blocked-dates` already key off `YYYY-MM-DDT00:00:00.000Z`,
 * so a booking has to land on exactly that instant to be found by them. A bare
 * `YYYY-MM-DD` is the reliable input — an ISO timestamp produced by a
 * browser east of UTC lands on the *previous* calendar day, which is how a
 * visitor in Tokyo could book Monday and have it stored as Sunday.
 */
export function parseBookingDate(input: unknown): Date | null {
  if (typeof input !== "string") {
    if (input instanceof Date && !isNaN(input.getTime())) return input;
    return null;
  }
  if (YMD.test(input)) {
    const d = new Date(`${input}T00:00:00.000Z`);
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(input);
  if (isNaN(d.getTime())) return null;
  // Normalise a full timestamp to the same UTC-midnight convention.
  return new Date(`${d.toISOString().slice(0, 10)}T00:00:00.000Z`);
}

/**
 * Day-of-week of a stored booking date, read in UTC.
 *
 * Bookings are stored at UTC midnight of the calendar day (see
 * parseBookingDate), so UTC is the zone that gives back the day the visitor
 * actually picked. `getDay()` would answer in the server's zone instead.
 */
export function bookingDayOfWeek(date: Date): number {
  return date.getUTCDay();
}
