import { jsonObject } from "@/lib/http/body";
import { clientIp } from "@/lib/client-ip";
import { NextResponse } from "next/server";
import { boundedObject } from "@/lib/validate/json";
import prisma from "@/lib/prisma";
import { checkRateLimit } from "@/lib/require-admin";

// Unauthenticated analytics write. Same shape as /api/analytics/event, which
// already caps its fields — this one passed the request through untouched, so
// any caller could fill the table with rows of arbitrary size.
export async function POST(req: Request) {
  const ip = clientIp(req.headers);
  if (!(await checkRateLimit(`tool-usage:${ip}`, 60, 60_000))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await jsonObject(req);
    const { tool, sessionId, metadata } = body;

    if (!tool || typeof tool !== "string") {
      return NextResponse.json({ error: "tool required" }, { status: 400 });
    }

    await prisma.toolUsage.create({
      data: {
        tool: tool.slice(0, 100),
        sessionId: typeof sessionId === "string" ? sessionId.slice(0, 64) : null,
        metadata: (boundedObject(metadata) ?? undefined) as object | undefined,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    // Fire-and-forget analytics: the caller does not read the result and cannot
    // act on a failure, so a 500 here only produced a console error on every
    // page that uses a tool. Record it server-side and stay quiet.
    console.error("[POST /api/tool-usage]", error);
    return new NextResponse(null, { status: 204 });
  }
}
