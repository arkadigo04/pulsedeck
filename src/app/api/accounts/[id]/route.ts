import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isValidPlatform } from "@/lib/platforms";
import { mergeAccountConfigJson, parseExtraConfig } from "@/lib/publishers/types";
import {
  isValidAuthMode,
  isValidHttpUrl,
  normalizeHandle,
  sanitizeAccount,
} from "@/lib/serializers";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const existing = await prisma.socialAccount.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Cuenta no encontrada." }, { status: 404 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const data: {
    platform?: string;
    authMode?: string;
    name?: string;
    handle?: string;
    externalAccountId?: string | null;
    webhookUrl?: string | null;
    accessToken?: string | null;
    refreshToken?: string | null;
    tokenExpiresAt?: Date | null;
    configJson?: string | null;
    isActive?: boolean;
  } = {};

  if (body.platform !== undefined) {
    if (!isValidPlatform(body.platform)) {
      return NextResponse.json({ error: "Plataforma no válida." }, { status: 400 });
    }
    data.platform = body.platform;
  }

  if (body.authMode !== undefined) {
    if (!isValidAuthMode(body.authMode)) {
      return NextResponse.json(
        { error: "Modo de autenticación inválido." },
        { status: 400 }
      );
    }
    data.authMode = body.authMode;
  }

  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return NextResponse.json(
        { error: "El nombre de marca no puede estar vacío." },
        { status: 400 }
      );
    }
    data.name = name;
  }

  if (body.handle !== undefined) {
    const handle = typeof body.handle === "string" ? normalizeHandle(body.handle) : "";
    if (!handle) {
      return NextResponse.json(
        { error: "El handle no puede estar vacío." },
        { status: 400 }
      );
    }
    data.handle = handle;
  }

  if (body.externalAccountId !== undefined) {
    const ext =
      typeof body.externalAccountId === "string" ? body.externalAccountId.trim() : "";
    data.externalAccountId = ext || null;
  }

  if (body.webhookUrl !== undefined) {
    const rawWebhook = typeof body.webhookUrl === "string" ? body.webhookUrl.trim() : "";
    if (rawWebhook && !isValidHttpUrl(rawWebhook)) {
      return NextResponse.json(
        { error: "La URL del webhook debe empezar por http:// o https://." },
        { status: 400 }
      );
    }
    data.webhookUrl = rawWebhook || null;
  }

  if (body.clearAccessToken === true) {
    data.accessToken = null;
  } else if (typeof body.accessToken === "string" && body.accessToken.trim().length > 0) {
    data.accessToken = body.accessToken.trim();
  }

  if (body.clearRefreshToken === true) {
    data.refreshToken = null;
  } else if (typeof body.refreshToken === "string" && body.refreshToken.trim().length > 0) {
    data.refreshToken = body.refreshToken.trim();
  }

  if (body.tokenExpiresAt !== undefined) {
    if (body.tokenExpiresAt === null || body.tokenExpiresAt === "") {
      data.tokenExpiresAt = null;
    } else if (typeof body.tokenExpiresAt === "string") {
      const parsed = new Date(body.tokenExpiresAt);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { error: "La fecha de expiración del token no es válida." },
          { status: 400 }
        );
      }
      data.tokenExpiresAt = parsed;
    }
  }

  const rawConfigInput = body.config ?? body.configJson;
  if (rawConfigInput !== undefined || body.clearExtraSecrets === true) {
    const current = parseExtraConfig(existing.configJson);
    if (body.clearExtraSecrets === true) {
      delete current.apiKey;
      delete current.apiSecret;
      delete current.accessSecret;
    }

    if (typeof rawConfigInput === "string" && rawConfigInput.trim()) {
      try {
        const parsed = JSON.parse(rawConfigInput) as unknown;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          return NextResponse.json({ error: "configJson inválido." }, { status: 400 });
        }
      } catch {
        return NextResponse.json({ error: "configJson inválido." }, { status: 400 });
      }
    }

    data.configJson = mergeAccountConfigJson(rawConfigInput ?? {}, current);
  }

  if (typeof body.isActive === "boolean") {
    data.isActive = body.isActive;
  }

  const updated = await prisma.socialAccount.update({
    where: { id },
    data,
  });

  return NextResponse.json({ account: sanitizeAccount(updated) });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const existing = await prisma.socialAccount.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Cuenta no encontrada." }, { status: 404 });
  }

  await prisma.socialAccount.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
