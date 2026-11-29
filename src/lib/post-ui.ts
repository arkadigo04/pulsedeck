import type { PostStatus } from "@/lib/types";

export const POST_STATUS_META: Record<
  PostStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  DRAFT: {
    label: "Borrador",
    badgeClass: "border-silver bg-paper text-slate",
    dotClass: "bg-stone",
  },
  SCHEDULED: {
    label: "Programado",
    badgeClass: "border-[#0099ff]/25 bg-info-banner text-[#007acc]",
    dotClass: "bg-action-blue",
  },
  PUBLISHED: {
    label: "Publicado",
    badgeClass: "border-silver bg-white text-graphite",
    dotClass: "bg-[#34a853]",
  },
  FAILED: {
    label: "Fallido",
    badgeClass: "border-[#ea4335]/30 bg-[#fef2f2] text-[#c5221f]",
    dotClass: "bg-[#ea4335]",
  },
};

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatTimeShort(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function isVideoUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return lower.endsWith(".mp4") || lower.endsWith(".mov");
}
