import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isValidPlatform } from "@/lib/platforms";
import { isValidHttpUrl, normalizeHandle, sanitizeAccount } from "@/lib/serializers";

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
    name?: string;
    handle?: string;
    webhookUrl?: string | null;
    accessToken?: string | null;
    isActive?: boolean;
  } = {};

  if (body.platform !== undefined) {
    if (!isValidPlatform(body.platform)) {
      return NextResponse.json({ error: "Plataforma no válida." }, { status: 400 });
    }
    data.platform = body.platform;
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
