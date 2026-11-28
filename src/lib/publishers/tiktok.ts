import { isVideoMediaUrl } from "@/lib/media";
import {
  extractApiError,
  parseJsonSafe,
  type PlatformPublisher,
  type PublishContext,
  type PublishResult,
} from "@/lib/publishers/types";

export class TikTokPublisher implements PlatformPublisher {
  readonly id = "tiktok-native";
  readonly platform = "TIKTOK" as const;

  supports(context: PublishContext): boolean {
    return context.authMode === "NATIVE" && context.platform === "TIKTOK";
  }

  async publish(context: PublishContext): Promise<PublishResult> {
    const accessToken = context.accessToken?.trim();
    if (!accessToken) {
      return {
        success: false,
        error: "TikTok requiere Access Token con permiso video.publish.",
      };
    }

    const signedVideoUrl = context.mediaUrls.find((url) => isVideoMediaUrl(url));
    if (!signedVideoUrl) {
      return {
        success: false,
        error: "TikTok requiere un vídeo (.mp4 o .mov) adjunto en la publicación.",
      };
    }

    const privacyLevel = context.config.privacyLevel || "SELF_ONLY";
    const title = context.content.trim().slice(0, 150);

    try {
      const response = await fetch(
        "https://open.tiktokapis.com/v2/post/publish/video/init/",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json; charset=UTF-8",
          },
          body: JSON.stringify({
            post_info: {
              title,
              privacy_level: privacyLevel,
              disable_duet: false,
              disable_comment: false,
              disable_stitch: false,
            },
            source_info: {
              source: "PULL_FROM_URL",
              video_url: signedVideoUrl,
            },
          }),
          signal: AbortSignal.timeout(20000),
        }
      );

      const data = await parseJsonSafe(response);
      const errObj =
        data?.error && typeof data.error === "object"
          ? (data.error as Record<string, unknown>)
          : null;
      const tiktokErrCode = typeof errObj?.code === "string" ? errObj.code : "";

      if (!response.ok || (tiktokErrCode && tiktokErrCode !== "ok")) {
        return {
          success: false,
          error: extractApiError(
            data,
            `Error publicando en TikTok (HTTP ${response.status})`
          ),
        };
      }

      const payloadData =
        data?.data && typeof data.data === "object"
          ? (data.data as Record<string, unknown>)
          : null;
      const externalPostId =
        typeof payloadData?.publish_id === "string" ? payloadData.publish_id : null;

      return { success: true, externalPostId };
    } catch (err) {
      return {
        success: false,
        error:
          err instanceof Error
            ? `Error TikTok: ${err.message}`
            : "Error desconocido publicando en TikTok.",
      };
    }
  }
}
