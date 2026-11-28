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
    badgeClass: "border-pink-500/25 bg-pink-500/10 text-pink-400",
    pillActiveClass: "border-pink-500/50 bg-pink-500/15 text-pink-200 ring-1 ring-pink-500/30",
    dotClass: "bg-pink-400",
    description: "Reels, carruseles y publicaciones de feed vía Graph API o webhook.",
  },
  X: {
    id: "X",
    label: "X (Twitter)",
    shortLabel: "X",
    charLimit: 280,
    badgeClass: "border-zinc-700 bg-zinc-800/80 text-zinc-200",
    pillActiveClass: "border-zinc-500 bg-zinc-800 text-white ring-1 ring-zinc-500/50",
    dotClass: "bg-zinc-200",
    description: "Posts cortos, hilos y multimedia programados.",
  },
  LINKEDIN: {
    id: "LINKEDIN",
    label: "LinkedIn",
    shortLabel: "IN",
    charLimit: 3000,
    badgeClass: "border-sky-500/25 bg-sky-500/10 text-sky-400",
    pillActiveClass: "border-sky-500/50 bg-sky-500/15 text-sky-200 ring-1 ring-sky-500/30",
    dotClass: "bg-sky-400",
    description: "Actualizaciones de perfil personal o página de empresa.",
  },
  TIKTOK: {
    id: "TIKTOK",
    label: "TikTok",
    shortLabel: "TT",
    charLimit: 2200,
    badgeClass: "border-teal-500/25 bg-teal-500/10 text-teal-400",
    pillActiveClass: "border-teal-500/50 bg-teal-500/15 text-teal-200 ring-1 ring-teal-500/30",
    dotClass: "bg-teal-400",
    description: "Vídeos verticales y automatización mediante webhook.",
  },
  YOUTUBE: {
    id: "YOUTUBE",
    label: "YouTube",
    shortLabel: "YT",
    charLimit: 5000,
    badgeClass: "border-red-500/25 bg-red-500/10 text-red-400",
    pillActiveClass: "border-red-500/50 bg-red-500/15 text-red-200 ring-1 ring-red-500/30",
    dotClass: "bg-red-400",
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
