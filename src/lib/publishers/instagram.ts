import { isVideoMediaUrl } from "@/lib/media";
import {
  extractApiError,
  parseJsonSafe,
  type PlatformPublisher,
  type PublishContext,
  type PublishResult,
} from "@/lib/publishers/types";

const GRAPH_BASE = "https://graph.facebook.com/v21.0";

async function graphPost(
  path: string,
  params: Record<string, string>
): Promise<{ ok: boolean; data: Record<string, unknown> | null; status: number }> {
  const body = new URLSearchParams(params);
  const response = await fetch(`${GRAPH_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(20000),
  });
  const data = await parseJsonSafe(response);
  return { ok: response.ok, data, status: response.status };
}

async function waitForContainerReady(
  containerId: string,
  accessToken: string,
  maxWaitMs = 60_000
): Promise<{ ready: boolean; error?: string }> {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    const url = `${GRAPH_BASE}/${encodeURIComponent(
      containerId
    )}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    const data = await parseJsonSafe(response);

    if (!response.ok) {
      return {
        ready: false,
        error: extractApiError(data, `Error al consultar estado (${response.status})`),
      };
    }

    const statusCode =
      typeof data?.status_code === "string" ? data.status_code.toUpperCase() : "";
    if (statusCode === "FINISHED" || statusCode === "PUBLISHED") {
      return { ready: true };
    }
    if (statusCode === "ERROR" || statusCode === "EXPIRED") {
      return {
        ready: false,
        error: `El procesamiento del vídeo falló en Meta (${statusCode}).`,
      };
    }

    await new Promise((resolve) => setTimeout(resolve, 3000));
  }

  return {
    ready: false,
    error: "Tiempo de espera agotado (60s) esperando procesamiento de vídeo en Instagram.",
  };
}

export class InstagramPublisher implements PlatformPublisher {
  readonly id = "instagram-native";
  readonly platform = "INSTAGRAM" as const;

  supports(context: PublishContext): boolean {
    return context.authMode === "NATIVE" && context.platform === "INSTAGRAM";
  }

  async publish(context: PublishContext): Promise<PublishResult> {
    const igUserId = context.externalAccountId?.trim();
    const accessToken = context.accessToken?.trim();

    if (!igUserId || !accessToken) {
      return {
        success: false,
        error: "Instagram requiere IG User ID (externalAccountId) y Access Token.",
      };
    }

    if (context.mediaUrls.length === 0) {
      return {
        success: false,
        error: "Instagram requiere al menos 1 imagen o vídeo para publicar.",
      };
    }

    try {
      let creationId: string | null = null;

      if (context.mediaUrls.length === 1) {
        const mediaUrl = context.mediaUrls[0];
        const isVideo = isVideoMediaUrl(mediaUrl);

        const containerRes = await graphPost(
          `/${encodeURIComponent(igUserId)}/media`,
          isVideo
            ? {
                media_type: "REELS",
                video_url: mediaUrl,
                caption: context.content,
                access_token: accessToken,
              }
            : {
                image_url: mediaUrl,
                caption: context.content,
                access_token: accessToken,
              }
        );

        if (!containerRes.ok || typeof containerRes.data?.id !== "string") {
          return {
            success: false,
            error: extractApiError(
              containerRes.data,
              `Error creando container en Instagram (HTTP ${containerRes.status})`
            ),
          };
        }

        creationId = containerRes.data.id;

        if (isVideo) {
          const ready = await waitForContainerReady(creationId, accessToken, 60_000);
          if (!ready.ready) {
            return { success: false, error: ready.error ?? "Reel no listo." };
          }
        }
      } else {
        // Carousel up to 10 items
        const items = context.mediaUrls.slice(0, 10);
        const childIds: string[] = [];

        for (const mediaUrl of items) {
          const isVideo = isVideoMediaUrl(mediaUrl);
          const childRes = await graphPost(
            `/${encodeURIComponent(igUserId)}/media`,
            isVideo
              ? {
                  media_type: "VIDEO",
                  video_url: mediaUrl,
                  is_carousel_item: "true",
                  access_token: accessToken,
                }
              : {
                  image_url: mediaUrl,
                  is_carousel_item: "true",
                  access_token: accessToken,
                }
          );

          if (!childRes.ok || typeof childRes.data?.id !== "string") {
            return {
              success: false,
              error: extractApiError(
                childRes.data,
                `Error creando item de carrusel (HTTP ${childRes.status})`
              ),
            };
          }

          if (isVideo) {
            const ready = await waitForContainerReady(
              childRes.data.id,
              accessToken,
              60_000
            );
            if (!ready.ready) {
              return { success: false, error: ready.error ?? "Vídeo de carrusel falló." };
            }
          }

          childIds.push(childRes.data.id);
        }

        const carouselRes = await graphPost(
          `/${encodeURIComponent(igUserId)}/media`,
          {
            media_type: "CAROUSEL",
            children: childIds.join(","),
            caption: context.content,
            access_token: accessToken,
          }
        );

        if (!carouselRes.ok || typeof carouselRes.data?.id !== "string") {
          return {
            success: false,
            error: extractApiError(
              carouselRes.data,
              `Error creando carrusel en Instagram (HTTP ${carouselRes.status})`
            ),
          };
        }

        creationId = carouselRes.data.id;
      }

      const publishRes = await graphPost(
        `/${encodeURIComponent(igUserId)}/media_publish`,
        {
          creation_id: creationId,
          access_token: accessToken,
        }
      );

      if (!publishRes.ok) {
        return {
          success: false,
          error: extractApiError(
            publishRes.data,
            `Error al publicar container en Instagram (HTTP ${publishRes.status})`
          ),
        };
      }

      const externalPostId =
        typeof publishRes.data?.id === "string" ? publishRes.data.id : null;
      return { success: true, externalPostId };
    } catch (err) {
      return {
        success: false,
        error:
          err instanceof Error
            ? `Error Instagram: ${err.message}`
            : "Error desconocido publicando en Instagram.",
      };
    }
  }
}
