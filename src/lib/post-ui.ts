import type { PostStatus } from "@/lib/types";

export const POST_STATUS_META: Record<
  PostStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  DRAFT: {
    label: "Borrador",
    badgeClass: "border-zinc-700 bg-zinc-800/80 text-zinc-300",
    dotClass: "bg-zinc-400",
  },
  SCHEDULED: {
    label: "Programado",
    badgeClass: "border-indigo-500/30 bg-indigo-500/15 text-indigo-300",
    dotClass: "bg-indigo-400",
  },
  PUBLISHED: {
    label: "Publicado",
    badgeClass: "border-emerald-500/30 bg-emerald-500/15 text-emerald-300",
    dotClass: "bg-emerald-400",
  },
  FAILED: {
    label: "Fallido",
    badgeClass: "border-red-500/30 bg-red-500/15 text-red-300",
    dotClass: "bg-red-400",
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
