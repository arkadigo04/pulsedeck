import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import { isVideoMediaUrl, resolveLocalMediaFromUrl } from "@/lib/media";
import {
  extractApiError,
  parseJsonSafe,
  type PlatformPublisher,
  type PublishContext,
  type PublishResult,
} from "@/lib/publishers/types";

function percentEncode(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

export function buildOAuth1Header(params: {
  method: string;
  url: string;
  consumerKey: string;
  consumerSecret: string;
  token: string;
  tokenSecret: string;
}): string {
  const consumerKey = params.consumerKey.trim();
  const consumerSecret = params.consumerSecret.trim();
  const token = params.token.trim();
  const tokenSecret = params.tokenSecret.trim();

  const parsedUrl = new URL(params.url);
  const baseUrl = `${parsedUrl.origin}${parsedUrl.pathname}`;

  const oauthParams: Record<string, string> = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: crypto.randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_token: token,
    oauth_version: "1.0",
  };

  const allPairs: [string, string][] = [];
  for (const [k, v] of parsedUrl.searchParams.entries()) {
    allPairs.push([percentEncode(k), percentEncode(v)]);
  }
  for (const [k, v] of Object.entries(oauthParams)) {
    allPairs.push([percentEncode(k), percentEncode(v)]);
  }

  allPairs.sort((a, b) => {
    if (a[0] < b[0]) return -1;
    if (a[0] > b[0]) return 1;
    if (a[1] < b[1]) return -1;
    if (a[1] > b[1]) return 1;
    return 0;
  });
  const paramString = allPairs.map(([k, v]) => `${k}=${v}`).join("&");

  const baseString = [
    params.method.toUpperCase(),
    percentEncode(baseUrl),
    percentEncode(paramString),
  ].join("&");

  const signingKey = `${percentEncode(consumerSecret)}&${percentEncode(
    tokenSecret
  )}`;
  const signature = crypto
    .createHmac("sha1", signingKey)
    .update(baseString)
    .digest("base64");

  oauthParams.oauth_signature = signature;

  const headerParts = Object.keys(oauthParams)
    .sort()
    .map((k) => `${percentEncode(k)}="${percentEncode(oauthParams[k])}"`);

  return `OAuth ${headerParts.join(", ")}`;
}

async function uploadMediaToX(
  rawUrl: string,
  oauth1: {
    consumerKey: string;
    consumerSecret: string;
    token: string;
    tokenSecret: string;
  }
): Promise<{ mediaId?: string; error?: string }> {
  const local = resolveLocalMediaFromUrl(rawUrl);
  if (!local) {
    return { error: `No se pudo localizar el archivo local: ${rawUrl}` };
  }

  if (isVideoMediaUrl(rawUrl)) {
    return {
      error:
        "La subida nativa directa en X soporta imágenes (JPG/PNG/WEBP/GIF); usa webhook o imágenes para X.",
    };
  }

  const buffer = await readFile(local.filePath);
  const uploadEndpoint = "https://upload.twitter.com/1.1/media/upload.json";
  const authHeader = buildOAuth1Header({
    method: "POST",
    url: uploadEndpoint,
    ...oauth1,
  });

  const form = new FormData();
  const blob = new Blob([buffer], { type: local.mimeType });
  form.append("media", blob, local.filename);

  const response = await fetch(uploadEndpoint, {
    method: "POST",
    headers: { Authorization: authHeader },
    body: form,
    signal: AbortSignal.timeout(25000),
  });

  const data = await parseJsonSafe(response);
  if (!response.ok || typeof data?.media_id_string !== "string") {
    return {
      error: extractApiError(
        data,
        `Error subiendo imagen a X (HTTP ${response.status})`
      ),
    };
  }

  return { mediaId: data.media_id_string };
}

export class XPublisher implements PlatformPublisher {
  readonly id = "x-native";
  readonly platform = "X" as const;

  supports(context: PublishContext): boolean {
    return context.authMode === "NATIVE" && context.platform === "X";
  }

  async publish(context: PublishContext): Promise<PublishResult> {
    const accessToken = context.accessToken?.trim();
    if (!accessToken) {
      return {
        success: false,
        error: "X requiere un Access Token (OAuth 2.0 Bearer o OAuth 1.0a Token).",
      };
    }

    const apiKey = context.config.apiKey?.trim() ?? "";
    const apiSecret = context.config.apiSecret?.trim() ?? "";
    const accessSecret = context.config.accessSecret?.trim() ?? "";
    const missingOAuth1 = [
      !apiKey ? "API Key" : null,
      !apiSecret ? "API Secret" : null,
      !accessSecret ? "Access Secret" : null,
    ].filter((item): item is string => Boolean(item));
    const hasOAuth1 = missingOAuth1.length === 0;
    const looksLikeOAuth1Token = /^\d+-/.test(accessToken);

    if (!hasOAuth1 && (looksLikeOAuth1Token || missingOAuth1.length < 3)) {
      return {
        success: false,
        error: `[OAuth 1.0a] Faltan claves requeridas para este Access Token: ${missingOAuth1.join(
          ", "
        )}.`,
      };
    }

    try {
      const mediaIds: string[] = [];

      if (context.rawMediaUrls.length > 0) {
        if (!hasOAuth1) {
          return {
            success: false,
            error:
              "Para adjuntar media en X se requieren las claves OAuth 1.0a (apiKey, apiSecret y accessSecret) además del Access Token.",
          };
        }

        for (const rawUrl of context.rawMediaUrls.slice(0, 4)) {
          const uploaded = await uploadMediaToX(rawUrl, {
            consumerKey: apiKey,
            consumerSecret: apiSecret,
            token: accessToken,
            tokenSecret: accessSecret,
          });
          if (uploaded.error || !uploaded.mediaId) {
            return {
              success: false,
              error: uploaded.error ?? "No se pudo subir el archivo media a X.",
            };
          }
          mediaIds.push(uploaded.mediaId);
        }
      }

      const tweetEndpoint = "https://api.x.com/2/tweets";
      const authHeader =
        hasOAuth1 && apiKey && apiSecret && accessSecret
          ? buildOAuth1Header({
              method: "POST",
              url: tweetEndpoint,
              consumerKey: apiKey,
              consumerSecret: apiSecret,
              token: accessToken,
              tokenSecret: accessSecret,
            })
          : `Bearer ${accessToken}`;

      const bodyPayload: Record<string, unknown> = {
        text: context.content,
      };
      if (mediaIds.length > 0) {
        bodyPayload.media = { media_ids: mediaIds };
      }

      const response = await fetch(tweetEndpoint, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(bodyPayload),
        signal: AbortSignal.timeout(15000),
      });

      const data = await parseJsonSafe(response);
      if (!response.ok) {
        return {
          success: false,
          error: extractApiError(data, `Error publicando en X (HTTP ${response.status})`),
        };
      }

      const tweetData =
        data?.data && typeof data.data === "object"
          ? (data.data as Record<string, unknown>)
          : null;
      const externalPostId =
        typeof tweetData?.id === "string" ? tweetData.id : null;

      return { success: true, externalPostId };
    } catch (err) {
      return {
        success: false,
        error:
          err instanceof Error
            ? `Error X: ${err.message}`
            : "Error desconocido publicando en X.",
      };
    }
  }
}
