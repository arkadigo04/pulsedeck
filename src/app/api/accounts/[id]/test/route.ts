import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isValidHttpUrl } from "@/lib/serializers";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const account = await prisma.socialAccount.findUnique({ where: { id } });
  if (!account) {
    return NextResponse.json({ error: "Cuenta no encontrada." }, { status: 404 });
  }

  if (!account.webhookUrl || !isValidHttpUrl(account.webhookUrl)) {
    return NextResponse.json(
      { error: "Esta cuenta no tiene un Webhook URL válido configurado." },
      { status: 400 }
    );
  }

  const payload = {
    test: true,
    platform: account.platform,
    handle: account.handle,
    message: "Test desde PulseDeck",
  };

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "User-Agent": "PulseDeck-Webhook-Tester/1.0",
    };
    if (account.accessToken) {
      headers.Authorization = `Bearer ${account.accessToken}`;
    }

    const response = await fetch(account.webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          ok: false,
          status: response.status,
          error: `El webhook respondió con código HTTP ${response.status}.`,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      status: response.status,
      message: `Webhook respondió correctamente (HTTP ${response.status}).`,
    });
  } catch (err) {
    const reason =
      err instanceof Error ? err.message : "No se pudo conectar con el webhook.";
    return NextResponse.json(
      { ok: false, error: `Error al enviar test: ${reason}` },
      { status: 502 }
    );
  }
}
