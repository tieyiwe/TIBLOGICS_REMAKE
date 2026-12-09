import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAvailability, slotsForDate } from "@/lib/booking/availability";
import { isPastSlot } from "@/lib/booking/past-slot";

/**
 * One date's times: the ones the owner offers that day (weekday plan or the
 * date's exception), minus booked ones and ones already past. Public: the
 * booking form and the Tibo chat call it. Only times, never who booked.
 */
export async function GET(req: Request) {
  try {
    const date = new URL(req.url).searchParams.get("date") ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "date query param is required (YYYY-MM-DD)" }, { status: 400 });
    }
    const start = new Date(`${date}T00:00:00.000Z`);
    const end = new Date(`${date}T23:59:59.999Z`);
    const [appointments, blocked, availability] = await Promise.all([
      prisma.appointment.findMany({ where: { date: { gte: start, lte: end }, status: { not: "CANCELLED" } }, select: { timeSlot: true } }),
      prisma.blockedDate.findFirst({ where: { date: { gte: start, lte: end } } }),
      getAvailability(),
    ]);
    const bookedSlots = appointments.map((a) => a.timeSlot);
    const offered = blocked ? [] : slotsForDate(availability, date);
    return NextResponse.json(
      {
        bookedSlots,
        isBlocked: !!blocked || offered.length === 0,
        // The times still open on that date.
        slots: offered.filter((s) => !bookedSlots.includes(s) && !isPastSlot(date, s)),
        offered,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[GET /api/appointments/available]", error);
    return NextResponse.json({ error: "Failed to fetch available slots" }, { status: 500 });
  }
}
