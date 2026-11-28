import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isValidPlatform } from "@/lib/platforms";
import { mergeAccountConfigJson } from "@/lib/publishers/types";
import {
  isValidAuthMode,
  isValidHttpUrl,
  normalizeHandle,
  sanitizeAccount,
} from "@/lib/serializers";

export async function GET(request: NextRequest) {
  const activeOnly = request.nextUrl.searchParams.get("active") === "true";

  const accounts = await prisma.socialAccount.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    accounts: accounts.map(sanitizeAccount),
  });
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  if (!isValidPlatform(body.platform)) {
    return NextResponse.json({ error: "Plataforma no válida." }, { status: 400 });
  }

  const authMode = body.authMode === undefined ? "WEBHOOK" : body.authMode;
  if (!isValidAuthMode(authMode)) {
    return NextResponse.json(
      { error: "Modo de autenticación inválido (WEBHOOK o NATIVE)." },
      { status: 400 }
    );
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return NextResponse.json(
      { error: "El nombre de marca es obligatorio." },
      { status: 400 }
    );
  }

  const handle = typeof body.handle === "string" ? normalizeHandle(body.handle) : "";
  if (!handle) {
    return NextResponse.json(
      { error: "El handle (@usuario) es obligatorio." },
      { status: 400 }
    );
  }

  const rawWebhook = typeof body.webhookUrl === "string" ? body.webhookUrl.trim() : "";
  if (rawWebhook && !isValidHttpUrl(rawWebhook)) {
    return NextResponse.json(
      { error: "La URL del webhook debe empezar por http:// o https://." },
      { status: 400 }
    );
  }

  let tokenExpiresAt: Date | null = null;
  if (typeof body.tokenExpiresAt === "string" && body.tokenExpiresAt.trim()) {
    const parsed = new Date(body.tokenExpiresAt);
    if (Number.isNaN(parsed.getTime())) {
      return NextResponse.json(
        { error: "La fecha de expiración del token no es válida." },
        { status: 400 }
      );
    }
    tokenExpiresAt = parsed;
  }

  const externalAccountId =
    typeof body.externalAccountId === "string" && body.externalAccountId.trim()
      ? body.externalAccountId.trim()
      : null;

  const rawToken = typeof body.accessToken === "string" ? body.accessToken.trim() : "";
  const rawRefresh = typeof body.refreshToken === "string" ? body.refreshToken.trim() : "";
  const configJson = mergeAccountConfigJson(body.config ?? body.configJson);
  const isActive = typeof body.isActive === "boolean" ? body.isActive : true;

  const account = await prisma.socialAccount.create({
    data: {
      platform: body.platform,
      authMode,
      name,
      handle,
      externalAccountId,
      webhookUrl: rawWebhook || null,
      accessToken: rawToken || null,
      refreshToken: rawRefresh || null,
      tokenExpiresAt,
      configJson,
      isActive,
    },
  });

  return NextResponse.json({ account: sanitizeAccount(account) }, { status: 201 });
}
