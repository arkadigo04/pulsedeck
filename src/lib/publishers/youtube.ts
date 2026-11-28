import { readFile, stat } from "node:fs/promises";
import { isVideoMediaUrl, resolveLocalMediaFromUrl } from "@/lib/media";
import {
  extractApiError,
  parseJsonSafe,
  type PlatformPublisher,
  type PublishContext,
  type PublishResult,
} from "@/lib/publishers/types";

export class YouTubePublisher implements PlatformPublisher {
  readonly id = "youtube-native";
  readonly platform = "YOUTUBE" as const;

  supports(context: PublishContext): boolean {
    return context.authMode === "NATIVE" && context.platform === "YOUTUBE";
  }

  async publish(context: PublishContext): Promise<PublishResult> {
    const accessToken = context.accessToken?.trim();
    if (!accessToken) {
      return {
        success: false,
        error: "YouTube requiere Access Token OAuth 2.0 (scope youtube.upload).",
      };
    }

    const rawVideoUrl = context.rawMediaUrls.find((url) => isVideoMediaUrl(url));
    if (!rawVideoUrl) {
      return {
        success: false,
        error: "YouTube requiere un archivo de vídeo (.mp4 o .mov) subido localmente.",
      };
    }

    const local = resolveLocalMediaFromUrl(rawVideoUrl);
    if (!local) {
      return {
        success: false,
        error: `No se pudo localizar el vídeo local en UPLOAD_DIR: ${rawVideoUrl}`,
      };
    }

    try {
      const fileStat = await stat(local.filePath);
      const lines = context.content
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
      const title = (lines[0] || context.config.defaultTitle || "PulseDeck Video").slice(
        0,
        100
      );
      const description =
        lines.length > 1 ? lines.slice(1).join("\n") : context.content.trim();
      const privacyStatus = context.config.privacyStatus || "private";

      const initRes = await fetch(
        "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json; charset=UTF-8",
            "X-Upload-Content-Length": String(fileStat.size),
            "X-Upload-Content-Type": local.mimeType,
          },
          body: JSON.stringify({
            snippet: {
              title,
              description,
            },
            status: {
              privacyStatus,
            },
          }),
          signal: AbortSignal.timeout(15000),
        }
      );

      if (!initRes.ok) {
        const errData = await parseJsonSafe(initRes);
        return {
          success: false,
          error: extractApiError(
            errData,
            `Error iniciando subida resumable a YouTube (HTTP ${initRes.status})`
          ),
        };
      }

      const uploadUrl = initRes.headers.get("location");
      if (!uploadUrl) {
        return {
          success: false,
          error: "YouTube no devolvió cabecera Location para subir el vídeo.",
        };
      }

      const videoBuffer = await readFile(local.filePath);
      const uploadRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Length": String(fileStat.size),
          "Content-Type": local.mimeType,
        },
        body: videoBuffer,
        signal: AbortSignal.timeout(120_000),
      });

      const uploadData = await parseJsonSafe(uploadRes);
      if (!uploadRes.ok) {
        return {
          success: false,
          error: extractApiError(
            uploadData,
            `Error subiendo vídeo a YouTube (HTTP ${uploadRes.status})`
          ),
        };
      }

      const externalPostId =
        typeof uploadData?.id === "string" ? uploadData.id : null;
      return { success: true, externalPostId };
    } catch (err) {
      return {
        success: false,
        error:
          err instanceof Error
            ? `Error YouTube: ${err.message}`
            : "Error desconocido publicando en YouTube.",
      };
    }
  }
}
