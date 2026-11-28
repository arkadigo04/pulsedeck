export const SOCIAL_PLATFORMS = [
  "INSTAGRAM",
  "X",
  "LINKEDIN",
  "TIKTOK",
  "YOUTUBE",
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const AUTH_MODES = ["WEBHOOK", "NATIVE"] as const;

export type AuthMode = (typeof AUTH_MODES)[number];

export const POST_STATUSES = [
  "DRAFT",
  "SCHEDULED",
  "PUBLISHED",
  "FAILED",
] as const;

export type PostStatus = (typeof POST_STATUSES)[number];

export const PLATFORM_STATUSES = [
  "PENDING",
  "PUBLISHED",
  "FAILED",
] as const;

export type PlatformStatus = (typeof PLATFORM_STATUSES)[number];
