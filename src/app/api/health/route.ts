import { NextResponse } from "next/server";
import { getSchedulerStatus } from "@/lib/scheduler";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      timestamp: new Date().toISOString(),
      scheduler: getSchedulerStatus(),
    },
    { status: 200 }
  );
}
