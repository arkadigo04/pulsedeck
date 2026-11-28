import { signMediaUrl } from "@/lib/media";
import { prisma } from "@/lib/prisma";
import { InstagramPublisher } from "@/lib/publishers/instagram";
import { LinkedInPublisher } from "@/lib/publishers/linkedin";
import { TikTokPublisher } from "@/lib/publishers/tiktok";
import {
  parseExtraConfig,
  type PlatformPublisher,
  type PublishContext,
  type PublishResult,
} from "@/lib/publishers/types";
import { XPublisher } from "@/lib/publishers/x";
import { YouTubePublisher } from "@/lib/publishers/youtube";
import { parseMediaUrls, serializePost, type PublicPost } from "@/lib/serializers";
import type { AuthMode, SocialPlatform } from "@/lib/types";

export type { PlatformPublisher, PublishContext, PublishResult };

function getPublicBaseUrl(): string {
  const raw = process.env.PUBLIC_BASE_URL?.trim() || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function toAbsoluteMediaUrls(mediaUrls: string[]): string[] {
  const baseUrl = getPublicBaseUrl();
  return mediaUrls.map((url) => {
    const trimmed = url.trim();
    if (trimmed.startsWith("/api/media/")) {
      const rawName = trimmed.slice("/api/media/".length).split("?")[0];
      const signedPath = signMediaUrl(decodeURIComponent(rawName));
      return `${baseUrl}${signedPath}`;
    }
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      return trimmed;
    }
    const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    return `${baseUrl}${normalizedPath}`;
  });
}

class WebhookPublisher implements PlatformPublisher {
  readonly id = "webhook";

  supports(context: PublishContext): boolean {
    return (
      context.authMode === "WEBHOOK" &&
      Boolean(context.webhookUrl && context.webhookUrl.trim().length > 0)
    );
  }

  async publish(context: PublishContext): Promise<PublishResult> {
    if (!context.webhookUrl) {
      return { success: false, error: "Sin webhook configurado" };
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "User-Agent": "PulseDeck-Publisher/1.0",
    };

    if (context.accessToken && context.accessToken.trim().length > 0) {
      headers.Authorization = `Bearer ${context.accessToken.trim()}`;
    }

    const payload = {
      postId: context.postId,
      targetId: context.targetId,
      platform: context.platform,
      accountName: context.accountName,
      handle: context.handle,
      content: context.content,
      mediaUrls: context.mediaUrls,
      scheduledAt: context.scheduledAt,
      publishedAt: context.publishedAt,
    };

    try {
      const response = await fetch(context.webhookUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });

      const responseText = await response.text();
      let parsedJson: Record<string, unknown> | null = null;
      if (responseText) {
        try {
          const parsed = JSON.parse(responseText) as unknown;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            parsedJson = parsed as Record<string, unknown>;
          }
        } catch {
          // Non-JSON response body is fine
        }
      }

      if (!response.ok) {
        const remoteErr =
          (parsedJson && typeof parsedJson.error === "string" && parsedJson.error) ||
          `Webhook respondió con HTTP ${response.status}`;
        return { success: false, error: remoteErr };
      }

      const rawExternalId =
        parsedJson?.externalPostId ?? parsedJson?.id ?? parsedJson?.postId;
      const externalPostId =
        typeof rawExternalId === "string" || typeof rawExternalId === "number"
          ? String(rawExternalId)
          : null;

      return { success: true, externalPostId };
    } catch (err) {
      const reason =
        err instanceof Error ? err.message : "Error desconocido al conectar";
      return { success: false, error: `Error webhook: ${reason}` };
    }
  }
}

const NATIVE_PUBLISHERS: PlatformPublisher[] = [
  new InstagramPublisher(),
  new XPublisher(),
  new LinkedInPublisher(),
  new TikTokPublisher(),
  new YouTubePublisher(),
];
const FALLBACK_WEBHOOK_PUBLISHER = new WebhookPublisher();

function resolvePublisher(context: PublishContext): PlatformPublisher | null {
  if (context.authMode === "NATIVE") {
    return (
      NATIVE_PUBLISHERS.find((publisher) => publisher.supports(context)) ?? null
    );
  }
  if (FALLBACK_WEBHOOK_PUBLISHER.supports(context)) {
    return FALLBACK_WEBHOOK_PUBLISHER;
  }
  return null;
}

export async function publishPost(postId: string): Promise<PublicPost | null> {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: {
      targets: {
        include: { socialAccount: true },
      },
    },
  });

  if (!post) {
    return null;
  }

  if (post.targets.length === 0) {
    const failedEmpty = await prisma.post.update({
      where: { id: post.id },
      data: {
        status: "FAILED",
        errorMessage: "No hay cuentas destino configuradas.",
      },
      include: {
        targets: {
          include: { socialAccount: true },
        },
      },
    });
    return serializePost(failedEmpty);
  }

  const now = new Date();
  const publishedAtIso = now.toISOString();
  const rawMediaUrls = parseMediaUrls(post.mediaUrls);
  const absoluteMediaUrls = toAbsoluteMediaUrls(rawMediaUrls);

  for (const target of post.targets) {
    if (target.platformStatus === "PUBLISHED") {
      continue;
    }

    const authMode: AuthMode =
      target.socialAccount.authMode === "NATIVE" ? "NATIVE" : "WEBHOOK";

    const context: PublishContext = {
      postId: post.id,
      targetId: target.id,
      platform: target.socialAccount.platform as SocialPlatform,
      authMode,
      accountName: target.socialAccount.name,
      handle: target.socialAccount.handle,
      content: post.content,
      mediaUrls: absoluteMediaUrls,
      rawMediaUrls,
      scheduledAt: post.scheduledAt ? post.scheduledAt.toISOString() : null,
      publishedAt: publishedAtIso,
      webhookUrl: target.socialAccount.webhookUrl,
      accessToken: target.socialAccount.accessToken,
      externalAccountId: target.socialAccount.externalAccountId,
      refreshToken: target.socialAccount.refreshToken,
      tokenExpiresAt: target.socialAccount.tokenExpiresAt
        ? target.socialAccount.tokenExpiresAt.toISOString()
        : null,
      config: parseExtraConfig(target.socialAccount.configJson),
    };

    const publisher = resolvePublisher(context);
    if (!publisher) {
      await prisma.postTarget.update({
        where: { id: target.id },
        data: {
          platformStatus: "FAILED",
          error:
            authMode === "NATIVE"
              ? `No hay conector nativo disponible para ${context.platform}`
              : "Sin webhook ni conector configurado",
        },
      });
      continue;
    }

    const result = await publisher.publish(context);
    await prisma.postTarget.update({
      where: { id: target.id },
      data: {
        platformStatus: result.success ? "PUBLISHED" : "FAILED",
        externalPostId: result.success
          ? (result.externalPostId ?? target.externalPostId)
          : target.externalPostId,
        error: result.success
          ? null
          : (result.error ?? "Error desconocido al publicar"),
      },
    });
  }

  const refreshedTargets = await prisma.postTarget.findMany({
    where: { postId: post.id },
    include: { socialAccount: true },
  });

  const failedTargets = refreshedTargets.filter(
    (t) => t.platformStatus !== "PUBLISHED"
  );

  const allPublished = failedTargets.length === 0;
  const errorSummary = allPublished
    ? null
    : failedTargets
        .map(
          (t) =>
            `@${t.socialAccount.handle} (${t.socialAccount.platform}): ${
              t.error || "Error"
            }`
        )
        .join(" | ");

  const updatedPost = await prisma.post.update({
    where: { id: post.id },
    data: {
      status: allPublished ? "PUBLISHED" : "FAILED",
      publishedAt: allPublished ? now : post.publishedAt,
      errorMessage: errorSummary,
    },
    include: {
      targets: {
        include: { socialAccount: true },
      },
    },
  });

  return serializePost(updatedPost);
}
