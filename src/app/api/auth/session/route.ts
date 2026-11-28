import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  isAuthDisabled,
  verifySessionToken,
} from "@/lib/auth";

export async function GET(request: NextRequest) {
  if (isAuthDisabled()) {
    return NextResponse.json({ authenticated: true, authDisabled: true });
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const authenticated = await verifySessionToken(token);
  return NextResponse.json({ authenticated, authDisabled: false });
}
