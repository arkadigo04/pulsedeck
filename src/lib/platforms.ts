import { SOCIAL_PLATFORMS, type SocialPlatform } from "@/lib/types";

export interface PlatformConfig {
  id: SocialPlatform;
  label: string;
  shortLabel: string;
  charLimit: number;
  badgeClass: string;
  pillActiveClass: string;
  dotClass: string;
  description: string;
}

export const PLATFORM_CONFIG: Record<SocialPlatform, PlatformConfig> = {
  INSTAGRAM: {
    id: "INSTAGRAM",
    label: "Instagram",
    shortLabel: "IG",
    charLimit: 2200,
    badgeClass: "border-silver bg-paper text-graphite",
    pillActiveClass: "border-ink bg-ink text-white",
    dotClass: "bg-graphite",
    description: "Reels, carruseles y publicaciones de feed vía Graph API o webhook.",
  },
  X: {
    id: "X",
    label: "X (Twitter)",
    shortLabel: "X",
    charLimit: 280,
    badgeClass: "border-silver bg-paper text-graphite",
    pillActiveClass: "border-ink bg-ink text-white",
    dotClass: "bg-ink",
    description: "Posts cortos, hilos y multimedia programados.",
  },
  LINKEDIN: {
    id: "LINKEDIN",
    label: "LinkedIn",
    shortLabel: "IN",
    charLimit: 3000,
    badgeClass: "border-silver bg-paper text-graphite",
    pillActiveClass: "border-ink bg-ink text-white",
    dotClass: "bg-action-blue",
    description: "Actualizaciones de perfil personal o página de empresa.",
  },
  TIKTOK: {
    id: "TIKTOK",
    label: "TikTok",
    shortLabel: "TT",
    charLimit: 2200,
    badgeClass: "border-silver bg-paper text-graphite",
    pillActiveClass: "border-ink bg-ink text-white",
    dotClass: "bg-slate",
    description: "Vídeos verticales y automatización mediante webhook.",
  },
  YOUTUBE: {
    id: "YOUTUBE",
    label: "YouTube",
    shortLabel: "YT",
    charLimit: 5000,
    badgeClass: "border-silver bg-paper text-graphite",
    pillActiveClass: "border-ink bg-ink text-white",
    dotClass: "bg-[#ea4335]",
    description: "Shorts y publicaciones programadas para tu canal.",
  },
};

export function isValidPlatform(value: unknown): value is SocialPlatform {
  return typeof value === "string" && (SOCIAL_PLATFORMS as readonly string[]).includes(value);
}

export function getRestrictiveLimit(platforms: SocialPlatform[]): {
  limit: number;
  platform: SocialPlatform | null;
} {
  if (platforms.length === 0) {
    return { limit: 3000, platform: null };
  }

  let minLimit = Infinity;
  let minPlatform: SocialPlatform | null = null;

  for (const platform of platforms) {
    const cfg = PLATFORM_CONFIG[platform];
    if (cfg && cfg.charLimit < minLimit) {
      minLimit = cfg.charLimit;
      minPlatform = platform;
    }
  }

  return {
    limit: Number.isFinite(minLimit) ? minLimit : 3000,
    platform: minPlatform,
  };
}
