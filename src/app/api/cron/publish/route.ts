import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  isAuthDisabled,
  verifySessionToken,
} from "@/lib/auth";
import { processDuePosts } from "@/lib/scheduler";

function matchesCronSecret(headerValue: string | null): boolean {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected || !headerValue) {
    return false;
  }

  const a = crypto.createHash("sha256").update(headerValue).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const cronHeader = request.headers.get("x-cron-secret");
  const hasValidCronSecret = matchesCronSecret(cronHeader);

  if (!hasValidCronSecret && !isAuthDisabled()) {
    const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
    const isAuthenticated = await verifySessionToken(token);
    if (!isAuthenticated) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const result = await processDuePosts();
  return NextResponse.json({ ok: true, ...result });
}
