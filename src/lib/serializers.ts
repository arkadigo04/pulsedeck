import type { Post, PostTarget, SocialAccount } from "@prisma/client";
import type { PostStatus, SocialPlatform } from "@/lib/types";

export interface PublicSocialAccount {
  id: string;
  platform: SocialPlatform;
  name: string;
  handle: string;
  webhookUrl: string | null;
  isActive: boolean;
  createdAt: string;
  hasAccessToken: boolean;
  tokenPreview: string | null;
}

export interface PublicPostTarget {
  id: string;
  postId: string;
  socialAccountId: string;
  platformStatus: string;
  externalPostId: string | null;
  error: string | null;
  socialAccount: PublicSocialAccount;
}

export interface PublicPost {
  id: string;
  content: string;
  mediaUrls: string[];
  status: PostStatus;
  scheduledAt: string | null;
  publishedAt: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  targets: PublicPostTarget[];
}

export function sanitizeAccount(account: SocialAccount): PublicSocialAccount {
  const rawToken = account.accessToken?.trim() ?? "";
  const hasAccessToken = rawToken.length > 0;
  const tokenPreview = hasAccessToken
    ? rawToken.length > 4
      ? `••••${rawToken.slice(-4)}`
      : "••••"
    : null;

  return {
    id: account.id,
    platform: account.platform as SocialPlatform,
    name: account.name,
    handle: account.handle,
    webhookUrl: account.webhookUrl,
    isActive: account.isActive,
    createdAt: account.createdAt.toISOString(),
    hasAccessToken,
    tokenPreview,
  };
}

export function parseMediaUrls(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string" && item.length > 0);
    }
    return [];
  } catch {
    return [];
  }
}

type PostWithTargets = Post & {
  targets: (PostTarget & { socialAccount: SocialAccount })[];
};

export function serializePost(post: PostWithTargets): PublicPost {
  return {
    id: post.id,
    content: post.content,
    mediaUrls: parseMediaUrls(post.mediaUrls),
    status: post.status as PostStatus,
    scheduledAt: post.scheduledAt ? post.scheduledAt.toISOString() : null,
    publishedAt: post.publishedAt ? post.publishedAt.toISOString() : null,
    errorMessage: post.errorMessage,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
    targets: post.targets.map((target) => ({
      id: target.id,
      postId: target.postId,
      socialAccountId: target.socialAccountId,
      platformStatus: target.platformStatus,
      externalPostId: target.externalPostId,
      error: target.error,
      socialAccount: sanitizeAccount(target.socialAccount),
    })),
  };
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeHandle(value: string): string {
  return value.trim().replace(/^@+/, "");
}
