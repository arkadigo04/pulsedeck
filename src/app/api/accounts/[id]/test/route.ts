import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  extractApiError,
  parseExtraConfig,
  parseJsonSafe,
} from "@/lib/publishers/types";
import { buildOAuth1Header } from "@/lib/publishers/x";
import { isValidHttpUrl } from "@/lib/serializers";

async function testNativeConnection(account: {
  platform: string;
  externalAccountId: string | null;
  accessToken: string | null;
  configJson: string | null;
}): Promise<{ ok: boolean; status: number; detail?: string; error?: string }> {
  const accessToken = account.accessToken?.trim();
  if (!accessToken) {
    return {
      ok: false,
      status: 400,
      error: "Falta el Access Token para verificar la conexión nativa.",
    };
  }

  const config = parseExtraConfig(account.configJson);

  try {
    switch (account.platform) {
      case "INSTAGRAM": {
        const igUserId = account.externalAccountId?.trim();
        if (!igUserId) {
          return {
            ok: false,
            status: 400,
            error: "Falta el IG User ID (externalAccountId) de Instagram.",
          };
        }
        const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(
          igUserId
        )}?fields=id,username&access_token=${encodeURIComponent(accessToken)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
        const data = await parseJsonSafe(res);
        if (!res.ok) {
          return {
            ok: false,
            status: 502,
            error: extractApiError(data, `Meta Graph API HTTP ${res.status}`),
          };
        }
        const username =
          typeof data?.username === "string"
            ? `@${data.username}`
            : `ID ${String(data?.id ?? igUserId)}`;
        return {
          ok: true,
          status: res.status,
          detail: `Conectado como ${username}`,
        };
      }

      case "X": {
        const endpoint = "https://api.x.com/2/users/me";
        const authHeader =
          config.apiKey && config.apiSecret && config.accessSecret
            ? buildOAuth1Header({
                method: "GET",
                url: endpoint,
                consumerKey: config.apiKey,
                consumerSecret: config.apiSecret,
                token: accessToken,
                tokenSecret: config.accessSecret,
              })
            : `Bearer ${accessToken}`;

        const res = await fetch(endpoint, {
          headers: { Authorization: authHeader },
          signal: AbortSignal.timeout(10000),
        });
        const data = await parseJsonSafe(res);
        if (!res.ok) {
          return {
            ok: false,
            status: 502,
            error: extractApiError(data, `X API HTTP ${res.status}`),
          };
        }
        const userObj =
          data?.data && typeof data.data === "object"
            ? (data.data as Record<string, unknown>)
            : null;
        const username =
          typeof userObj?.username === "string"
            ? `@${userObj.username}`
            : "usuario X";
        return {
          ok: true,
          status: res.status,
          detail: `Conectado como ${username}`,
        };
      }

      case "LINKEDIN": {
        const res = await fetch("https://api.linkedin.com/v2/userinfo", {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(10000),
        });
        const data = await parseJsonSafe(res);
        if (!res.ok) {
          return {
            ok: false,
            status: 502,
            error: extractApiError(data, `LinkedIn API HTTP ${res.status}`),
          };
        }
        const label =
          (typeof data?.name === "string" && data.name) ||
          (typeof data?.email === "string" && data.email) ||
          (typeof data?.sub === "string" && data.sub) ||
          "LinkedIn";
        return {
          ok: true,
          status: res.status,
          detail: `Conectado como ${label}`,
        };
      }

      case "TIKTOK": {
        const res = await fetch(
          "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({}),
            signal: AbortSignal.timeout(10000),
          }
        );
        const data = await parseJsonSafe(res);
        const errObj =
          data?.error && typeof data.error === "object"
            ? (data.error as Record<string, unknown>)
            : null;
        const code = typeof errObj?.code === "string" ? errObj.code : "";
        if (!res.ok || (code && code !== "ok")) {
          return {
            ok: false,
            status: 502,
            error: extractApiError(data, `TikTok API HTTP ${res.status}`),
          };
        }
        const userContainer =
          data?.data && typeof data.data === "object"
            ? (data.data as Record<string, unknown>)
            : null;
        const userObj =
          userContainer?.user && typeof userContainer.user === "object"
            ? (userContainer.user as Record<string, unknown>)
            : null;
        const displayName =
          (typeof userObj?.display_name === "string" && userObj.display_name) ||
          (typeof userObj?.open_id === "string" && userObj.open_id) ||
          "TikTok";
        return {
          ok: true,
          status: res.status,
          detail: `Conectado como ${displayName}`,
        };
      }

      case "YOUTUBE": {
        const res = await fetch(
          "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            signal: AbortSignal.timeout(10000),
          }
        );
        const data = await parseJsonSafe(res);
        if (!res.ok) {
          return {
            ok: false,
            status: 502,
            error: extractApiError(data, `YouTube API HTTP ${res.status}`),
          };
        }
        const items = Array.isArray(data?.items) ? data.items : [];
        const first =
          items[0] && typeof items[0] === "object"
            ? (items[0] as Record<string, unknown>)
            : null;
        const snippet =
          first?.snippet && typeof first.snippet === "object"
            ? (first.snippet as Record<string, unknown>)
            : null;
        const channelTitle =
          typeof snippet?.title === "string" ? snippet.title : "Canal YouTube";
        return {
          ok: true,
          status: res.status,
          detail: `Conectado como ${channelTitle}`,
        };
      }

      default:
        return {
          ok: false,
          status: 400,
          error: `Plataforma no soportada para prueba nativa: ${account.platform}`,
        };
    }
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Error de conexión";
    return {
      ok: false,
      status: 502,
      error: `Error verificando conexión nativa: ${reason}`,
    };
  }
}

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const account = await prisma.socialAccount.findUnique({ where: { id } });
  if (!account) {
    return NextResponse.json({ error: "Cuenta no encontrada." }, { status: 404 });
  }

  if (account.authMode === "NATIVE") {
    const result = await testNativeConnection(account);
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error ?? "No se pudo verificar la conexión." },
        { status: result.status }
      );
    }
    return NextResponse.json({
      ok: true,
      detail: result.detail,
      message: result.detail,
    });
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
      detail: `Webhook respondió correctamente (HTTP ${response.status}).`,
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
