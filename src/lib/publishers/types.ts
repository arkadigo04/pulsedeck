import type { AuthMode, SocialPlatform } from "@/lib/types";

export interface AccountExtraConfig {
  // X OAuth 1.0a credentials for media uploads / tweet signing
  apiKey?: string;
  apiSecret?: string;
  accessSecret?: string;
  // TikTok Content Posting API v2
  privacyLevel?:
    | "SELF_ONLY"
    | "PUBLIC_TO_EVERYONE"
    | "MUTUAL_FOLLOW_FRIENDS"
    | "FOLLOWER_OF_CREATOR";
  // YouTube Data API v3
  privacyStatus?: "public" | "unlisted" | "private";
  defaultTitle?: string;
}

export interface PublishContext {
  postId: string;
  targetId: string;
  platform: SocialPlatform;
  authMode: AuthMode;
  accountName: string;
  handle: string;
  content: string;
  mediaUrls: string[];
  rawMediaUrls: string[];
  scheduledAt: string | null;
  publishedAt: string;
  webhookUrl: string | null;
  accessToken: string | null;
  externalAccountId: string | null;
  refreshToken: string | null;
  tokenExpiresAt: string | null;
  config: AccountExtraConfig;
}

export interface PublishResult {
  success: boolean;
  externalPostId?: string | null;
  error?: string | null;
}

export interface PlatformPublisher {
  readonly id: string;
  readonly platform?: SocialPlatform;
  supports(context: PublishContext): boolean;
  publish(context: PublishContext): Promise<PublishResult>;
}

export function parseExtraConfig(raw: string | null | undefined): AccountExtraConfig {
  if (!raw || raw.trim().length === 0) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const obj = parsed as Record<string, unknown>;
    const config: AccountExtraConfig = {};
    if (typeof obj.apiKey === "string" && obj.apiKey.trim()) {
      config.apiKey = obj.apiKey.trim();
    }
    if (typeof obj.apiSecret === "string" && obj.apiSecret.trim()) {
      config.apiSecret = obj.apiSecret.trim();
    }
    if (typeof obj.accessSecret === "string" && obj.accessSecret.trim()) {
      config.accessSecret = obj.accessSecret.trim();
    }
    if (
      obj.privacyLevel === "SELF_ONLY" ||
      obj.privacyLevel === "PUBLIC_TO_EVERYONE" ||
      obj.privacyLevel === "MUTUAL_FOLLOW_FRIENDS" ||
      obj.privacyLevel === "FOLLOWER_OF_CREATOR"
    ) {
      config.privacyLevel = obj.privacyLevel;
    }
    if (
      obj.privacyStatus === "public" ||
      obj.privacyStatus === "unlisted" ||
      obj.privacyStatus === "private"
    ) {
      config.privacyStatus = obj.privacyStatus;
    }
    if (typeof obj.defaultTitle === "string" && obj.defaultTitle.trim()) {
      config.defaultTitle = obj.defaultTitle.trim();
    }
    return config;
  } catch {
    return {};
  }
}

export function mergeAccountConfigJson(
  rawInput: unknown,
  existingConfig: AccountExtraConfig = {}
): string | null {
  if (rawInput === undefined) {
    return Object.keys(existingConfig).length > 0 ? JSON.stringify(existingConfig) : null;
  }

  let incomingObj: Record<string, unknown> = {};
  if (typeof rawInput === "string") {
    if (rawInput.trim()) {
      try {
        const parsed = JSON.parse(rawInput) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          incomingObj = parsed as Record<string, unknown>;
        }
      } catch {
        // Ignore invalid JSON string
      }
    }
  } else if (rawInput && typeof rawInput === "object" && !Array.isArray(rawInput)) {
    incomingObj = rawInput as Record<string, unknown>;
  }

  const merged: AccountExtraConfig = { ...existingConfig };

  for (const secretKey of ["apiKey", "apiSecret", "accessSecret"] as const) {
    const val = incomingObj[secretKey];
    if (typeof val === "string" && val.trim().length > 0) {
      merged[secretKey] = val.trim();
    }
  }

  if (
    incomingObj.privacyLevel === "SELF_ONLY" ||
    incomingObj.privacyLevel === "PUBLIC_TO_EVERYONE" ||
    incomingObj.privacyLevel === "MUTUAL_FOLLOW_FRIENDS" ||
    incomingObj.privacyLevel === "FOLLOWER_OF_CREATOR"
  ) {
    merged.privacyLevel = incomingObj.privacyLevel;
  } else if (incomingObj.privacyLevel === null || incomingObj.privacyLevel === "") {
    delete merged.privacyLevel;
  }

  if (
    incomingObj.privacyStatus === "public" ||
    incomingObj.privacyStatus === "unlisted" ||
    incomingObj.privacyStatus === "private"
  ) {
    merged.privacyStatus = incomingObj.privacyStatus;
  } else if (incomingObj.privacyStatus === null || incomingObj.privacyStatus === "") {
    delete merged.privacyStatus;
  }

  if (typeof incomingObj.defaultTitle === "string") {
    const t = incomingObj.defaultTitle.trim();
    if (t) {
      merged.defaultTitle = t;
    } else {
      delete merged.defaultTitle;
    }
  }

  return Object.keys(merged).length > 0 ? JSON.stringify(merged) : null;
}

export async function parseJsonSafe(
  response: Response
): Promise<Record<string, unknown> | null> {
  try {
    const text = await response.text();
    if (!text) return null;
    const parsed = JSON.parse(text) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export function extractApiError(
  parsed: Record<string, unknown> | null,
  fallback: string
): string {
  if (!parsed) return fallback;
  if (typeof parsed.error === "string" && parsed.error) return parsed.error;
  if (parsed.error && typeof parsed.error === "object") {
    const errObj = parsed.error as Record<string, unknown>;
    if (typeof errObj.message === "string" && errObj.message) {
      return errObj.message;
    }
  }
  if (typeof parsed.message === "string" && parsed.message) return parsed.message;
  if (typeof parsed.detail === "string" && parsed.detail) return parsed.detail;
  return fallback;
}
