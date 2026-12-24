import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

/**
 * The answer for a write the database refused because of what was asked:
 * 404 for a row that does not exist, 409 for a duplicate, 400 for values of
 * the wrong type. Null for a real failure, which stays a 500.
 */
export function refusedWrite(err: unknown): NextResponse | null {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2025") return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (err.code === "P2002") return NextResponse.json({ error: "Already exists" }, { status: 409 });
    if (err.code === "P2023" || err.code === "P2000") return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    return null;
  }
  if (err instanceof Prisma.PrismaClientValidationError) return NextResponse.json({ error: "Invalid data" }, { status: 400 });
  return null;
}
