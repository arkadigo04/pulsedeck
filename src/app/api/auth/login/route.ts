import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  createSessionToken,
  getSessionMaxAge,
  isAuthDisabled,
  verifyAppPassword,
} from "@/lib/auth";

export async function POST(request: NextRequest) {
  if (isAuthDisabled()) {
    return NextResponse.json({ ok: true, authDisabled: true });
  }

  if (!process.env.APP_PASSWORD || !process.env.AUTH_SECRET) {
    return NextResponse.json(
      {
        error:
          "Autenticación no configurada: faltan APP_PASSWORD o AUTH_SECRET en el entorno.",
      },
      { status: 500 }
    );
  }

  let password = "";
  try {
    const body = (await request.json()) as { password?: unknown };
    if (typeof body.password === "string") {
      password = body.password;
    }
  } catch {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  const valid = await verifyAppPassword(password);
  if (!valid) {
    return NextResponse.json(
      { error: "Contraseña incorrecta." },
      { status: 401 }
    );
  }

  const token = await createSessionToken();
  if (!token) {
    return NextResponse.json(
      { error: "No se pudo firmar la sesión." },
      { status: 500 }
    );
  }

  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.nextUrl.protocol === "https:";

  const response = NextResponse.json({ ok: true });
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: getSessionMaxAge(),
  });

  return response;
}
