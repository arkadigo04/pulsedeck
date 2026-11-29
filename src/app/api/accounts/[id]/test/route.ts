import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  extractApiError,
  parseExtraConfig,
  parseJsonSafe,
} from "@/lib/publishers/types";
import { buildOAuth1Header } from "@/lib/publishers/x";
import { isValidHttpUrl } from "@/lib/serializers";

interface TestResult {
  ok: boolean;
  upstreamStatus: number | null;
  authMethodUsed: string;
  detail?: string;
  error?: string;
}

function formatXError(
  data: Record<string, unknown> | null,
  status: number,
  authMethodUsed: string
): string {
  const title = typeof data?.title === "string" ? data.title.trim() : "";
  const detail = typeof data?.detail === "string" ? data.detail.trim() : "";

  let firstErrorMsg = "";
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    const first = data.errors[0];
    if (first && typeof first === "object") {
      const msg = (first as Record<string, unknown>).message;
      if (typeof msg === "string") firstErrorMsg = msg.trim();
    }
  }

  const message =
    detail ||
    firstErrorMsg ||
    extractApiError(data, `Error de autenticación o permisos en X`);
  const titlePart = title ? ` (${title})` : "";

  return `[${authMethodUsed}] HTTP ${status}${titlePart}: ${message}`;
}

async function testNativeConnection(account: {
  platform: string;
  externalAccountId: string | null;
  accessToken: string | null;
  configJson: string | null;
}): Promise<TestResult> {
  const accessToken = account.accessToken?.trim();
  if (!accessToken) {
    return {
      ok: false,
      upstreamStatus: null,
      authMethodUsed: "none",
      error: "Falta el Access Token para verificar la conexión nativa.",
    };
  }

  const config = parseExtraConfig(account.configJson);

  try {
    switch (account.platform) {
      case "INSTAGRAM": {
        const authMethodUsed = "Meta Graph OAuth";
        const igUserId = account.externalAccountId?.trim();
        if (!igUserId) {
          return {
            ok: false,
            upstreamStatus: null,
            authMethodUsed,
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
            upstreamStatus: res.status,
            authMethodUsed,
            error: extractApiError(data, `Meta Graph API HTTP ${res.status}`),
          };
        }
        const username =
          typeof data?.username === "string"
            ? `@${data.username}`
            : `ID ${String(data?.id ?? igUserId)}`;
        return {
          ok: true,
          upstreamStatus: res.status,
          authMethodUsed,
          detail: `Conectado como ${username}`,
        };
      }

      case "X": {
        const apiKey = config.apiKey?.trim() ?? "";
        const apiSecret = config.apiSecret?.trim() ?? "";
        const accessSecret = config.accessSecret?.trim() ?? "";

        const missingOAuth1 = [
          !apiKey ? "API Key" : null,
          !apiSecret ? "API Secret" : null,
          !accessSecret ? "Access Secret" : null,
        ].filter((item): item is string => Boolean(item));

        const looksLikeOAuth1Token = /^\d+-/.test(accessToken);
        const hasPartialOAuth1 = missingOAuth1.length > 0 && missingOAuth1.length < 3;

        if (missingOAuth1.length > 0 && (looksLikeOAuth1Token || hasPartialOAuth1)) {
          return {
            ok: false,
            upstreamStatus: null,
            authMethodUsed: "OAuth 1.0a",
            error: `[OAuth 1.0a] Faltan claves requeridas para este token: ${missingOAuth1.join(
              ", "
            )}. Edita la cuenta y guárdalas en la sección OAuth 1.0a.`,
          };
        }

        const useOAuth1 = missingOAuth1.length === 0;
        const authMethodUsed = useOAuth1 ? "OAuth 1.0a" : "Bearer";
        const endpoint = "https://api.x.com/2/users/me";
        const authHeader = useOAuth1
          ? buildOAuth1Header({
              method: "GET",
              url: endpoint,
              consumerKey: apiKey,
              consumerSecret: apiSecret,
              token: accessToken,
              tokenSecret: accessSecret,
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
            upstreamStatus: res.status,
            authMethodUsed,
            error: formatXError(data, res.status, authMethodUsed),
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
          upstreamStatus: res.status,
          authMethodUsed,
          detail: `Conectado como ${username} [${authMethodUsed}]`,
        };
      }

      case "LINKEDIN": {
        const authMethodUsed = "Bearer";
        const res = await fetch("https://api.linkedin.com/v2/userinfo", {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(10000),
        });
        const data = await parseJsonSafe(res);
        if (!res.ok) {
          return {
            ok: false,
            upstreamStatus: res.status,
            authMethodUsed,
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
          upstreamStatus: res.status,
          authMethodUsed,
          detail: `Conectado como ${label}`,
        };
      }

      case "TIKTOK": {
        const authMethodUsed = "Bearer";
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
            upstreamStatus: res.status,
            authMethodUsed,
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
          upstreamStatus: res.status,
          authMethodUsed,
          detail: `Conectado como ${displayName}`,
        };
      }

      case "YOUTUBE": {
        const authMethodUsed = "Bearer";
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
            upstreamStatus: res.status,
            authMethodUsed,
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
          upstreamStatus: res.status,
          authMethodUsed,
          detail: `Conectado como ${channelTitle}`,
        };
      }

      default:
        return {
          ok: false,
          upstreamStatus: null,
          authMethodUsed: "none",
          error: `Plataforma no soportada para prueba nativa: ${account.platform}`,
        };
    }
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Error de conexión";
    return {
      ok: false,
      upstreamStatus: null,
      authMethodUsed: account.platform,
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
    return NextResponse.json(
      { ok: false, error: "Cuenta no encontrada.", upstreamStatus: null, authMethodUsed: null },
      { status: 404 }
    );
  }

  if (account.authMode === "NATIVE") {
    const result = await testNativeConnection(account);
    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: result.error ?? "No se pudo verificar la conexión.",
          upstreamStatus: result.upstreamStatus,
          authMethodUsed: result.authMethodUsed,
        },
        { status: 200 }
      );
    }
    return NextResponse.json({
      ok: true,
      detail: result.detail,
      message: result.detail,
      upstreamStatus: result.upstreamStatus,
      authMethodUsed: result.authMethodUsed,
    });
  }

  if (!account.webhookUrl || !isValidHttpUrl(account.webhookUrl)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Esta cuenta no tiene un Webhook URL válido configurado.",
        upstreamStatus: null,
        authMethodUsed: "WEBHOOK",
      },
      { status: 200 }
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
          upstreamStatus: response.status,
          authMethodUsed: "WEBHOOK",
          error: `[Webhook] El endpoint respondió con código HTTP ${response.status}.`,
        },
        { status: 200 }
      );
    }

    return NextResponse.json({
      ok: true,
      upstreamStatus: response.status,
      authMethodUsed: "WEBHOOK",
      detail: `Webhook respondió correctamente (HTTP ${response.status}).`,
      message: `Webhook respondió correctamente (HTTP ${response.status}).`,
    });
  } catch (err) {
    const reason =
      err instanceof Error ? err.message : "No se pudo conectar con el webhook.";
    return NextResponse.json(
      {
        ok: false,
        upstreamStatus: null,
        authMethodUsed: "WEBHOOK",
        error: `[Webhook] Error al enviar test: ${reason}`,
      },
      { status: 200 }
    );
  }
}
