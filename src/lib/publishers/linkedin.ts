import { readFile } from "node:fs/promises";
import { isVideoMediaUrl, resolveLocalMediaFromUrl } from "@/lib/media";
import {
  extractApiError,
  parseJsonSafe,
  type PlatformPublisher,
  type PublishContext,
  type PublishResult,
} from "@/lib/publishers/types";

const LINKEDIN_VERSION = "202405";

async function uploadImageToLinkedIn(
  rawUrl: string,
  authorUrn: string,
  accessToken: string
): Promise<{ imageUrn?: string; error?: string }> {
  const local = resolveLocalMediaFromUrl(rawUrl);
  if (!local) {
    return { error: `No se pudo leer la imagen local: ${rawUrl}` };
  }
  if (isVideoMediaUrl(rawUrl)) {
    return { error: "El conector nativo de LinkedIn solo soporta imágenes actualmente." };
  }

  const initRes = await fetch(
    "https://api.linkedin.com/rest/images?action=initializeUpload",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "LinkedIn-Version": LINKEDIN_VERSION,
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify({
        initializeUploadRequest: { owner: authorUrn },
      }),
      signal: AbortSignal.timeout(15000),
    }
  );

  const initData = await parseJsonSafe(initRes);
  const value =
    initData?.value && typeof initData.value === "object"
      ? (initData.value as Record<string, unknown>)
      : null;

  if (
    !initRes.ok ||
    typeof value?.uploadUrl !== "string" ||
    typeof value?.image !== "string"
  ) {
    return {
      error: extractApiError(
        initData,
        `Error inicializando subida en LinkedIn (HTTP ${initRes.status})`
      ),
    };
  }

  const buffer = await readFile(local.filePath);
  const putRes = await fetch(value.uploadUrl, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": local.mimeType,
    },
    body: buffer,
    signal: AbortSignal.timeout(25000),
  });

  if (!putRes.ok) {
    return {
      error: `Error subiendo imagen binaria a LinkedIn (HTTP ${putRes.status})`,
    };
  }

  return { imageUrn: value.image };
}

export class LinkedInPublisher implements PlatformPublisher {
  readonly id = "linkedin-native";
  readonly platform = "LINKEDIN" as const;

  supports(context: PublishContext): boolean {
    return context.authMode === "NATIVE" && context.platform === "LINKEDIN";
  }

  async publish(context: PublishContext): Promise<PublishResult> {
    const accessToken = context.accessToken?.trim();
    const authorUrn = context.externalAccountId?.trim();

    if (!accessToken || !authorUrn) {
      return {
        success: false,
        error:
          "LinkedIn requiere Access Token y Author URN (urn:li:person:... o urn:li:organization:...).",
      };
    }

    try {
      let imageUrn: string | undefined;
      if (context.rawMediaUrls.length > 0) {
        const uploaded = await uploadImageToLinkedIn(
          context.rawMediaUrls[0],
          authorUrn,
          accessToken
        );
        if (uploaded.error || !uploaded.imageUrn) {
          return {
            success: false,
            error: uploaded.error ?? "Error subiendo imagen a LinkedIn.",
          };
        }
        imageUrn = uploaded.imageUrn;
      }

      const postBody: Record<string, unknown> = {
        author: authorUrn,
        commentary: context.content,
        visibility: "PUBLIC",
        distribution: {
          feedDistribution: "MAIN_FEED",
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      };

      if (imageUrn) {
        postBody.content = {
          media: {
            id: imageUrn,
          },
        };
      }

      const response = await fetch("https://api.linkedin.com/rest/posts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          "LinkedIn-Version": LINKEDIN_VERSION,
          "X-Restli-Protocol-Version": "2.0.0",
        },
        body: JSON.stringify(postBody),
        signal: AbortSignal.timeout(15000),
      });

      const data = await parseJsonSafe(response);
      if (!response.ok) {
        return {
          success: false,
          error: extractApiError(
            data,
            `Error publicando en LinkedIn (HTTP ${response.status})`
          ),
        };
      }

      const externalPostId =
        response.headers.get("x-restli-id") ??
        (typeof data?.id === "string" ? data.id : null);

      return { success: true, externalPostId };
    } catch (err) {
      return {
        success: false,
        error:
          err instanceof Error
            ? `Error LinkedIn: ${err.message}`
            : "Error desconocido publicando en LinkedIn.",
      };
    }
  }
}
