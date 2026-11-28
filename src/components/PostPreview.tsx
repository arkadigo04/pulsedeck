"use client";

import {
  Bookmark,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Repeat2,
  Send,
  Share,
  ThumbsUp,
} from "lucide-react";
import type { PublicSocialAccount } from "@/lib/serializers";
import { PlatformIcon } from "@/components/PlatformIcon";

export type PreviewNetwork = "INSTAGRAM" | "X" | "LINKEDIN";

function isVideoUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return lower.endsWith(".mp4") || lower.endsWith(".mov");
}

function MediaFrame({
  mediaUrls,
  aspectClass,
}: {
  mediaUrls: string[];
  aspectClass: string;
}) {
  if (mediaUrls.length === 0) return null;
  const firstUrl = mediaUrls[0];
  const extraCount = mediaUrls.length - 1;

  return (
    <div className={`relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 ${aspectClass}`}>
      {isVideoUrl(firstUrl) ? (
        <video
          src={firstUrl}
          controls
          playsInline
          muted
          className="h-full w-full object-cover"
        />
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={firstUrl}
          alt="Vista previa multimedia"
          className="h-full w-full object-cover"
        />
      )}
      {extraCount > 0 && (
        <span className="absolute right-2.5 bottom-2.5 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
          +{extraCount} más
        </span>
      )}
    </div>
  );
}

export function PostPreview({
  network,
  onNetworkChange,
  content,
  mediaUrls,
  selectedAccounts,
}: {
  network: PreviewNetwork;
  onNetworkChange: (network: PreviewNetwork) => void;
  content: string;
  mediaUrls: string[];
  selectedAccounts: PublicSocialAccount[];
}) {
  const matchingAccount =
    selectedAccounts.find((a) => a.platform === network) ?? selectedAccounts[0];

  const displayName = matchingAccount?.name || "Tu Marca";
  const displayHandle = matchingAccount?.handle || "pulsedeck";
  const initials = displayName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const text =
    content.trim() ||
    "Tu publicación aparecerá aquí en tiempo real mientras escribes...";
  const isPlaceholder = content.trim().length === 0;

  return (
    <div className="space-y-4">
      {/* Network Switcher */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/90 p-1">
        {(
          [
            { id: "INSTAGRAM", label: "Instagram" },
            { id: "X", label: "X" },
            { id: "LINKEDIN", label: "LinkedIn" },
          ] as const
        ).map((tab) => {
          const active = network === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNetworkChange(tab.id)}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-zinc-800 text-zinc-100 shadow-sm"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              <PlatformIcon platform={tab.id} className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Instagram Card Mockup */}
      {network === "INSTAGRAM" && (
        <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-xl">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 p-[1.5px]">
                <div className="flex h-full w-full items-center justify-center rounded-full bg-zinc-950 text-[11px] font-semibold text-zinc-100">
                  {initials}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-zinc-100">{displayHandle}</p>
                <p className="text-[10px] text-zinc-500">{displayName}</p>
              </div>
            </div>
            <MoreHorizontal className="h-4 w-4 text-zinc-500" />
          </div>

          {mediaUrls.length > 0 ? (
            <MediaFrame mediaUrls={mediaUrls} aspectClass="aspect-square rounded-none border-x-0" />
          ) : (
            <div className="flex aspect-square items-center justify-center border-y border-zinc-800/80 bg-zinc-900/60 text-xs text-zinc-600">
              Sin imagen o vídeo adjunto
            </div>
          )}

          <div className="space-y-2.5 p-4">
            <div className="flex items-center justify-between text-zinc-300">
              <div className="flex items-center gap-3.5">
                <Heart className="h-4 w-4" />
                <MessageCircle className="h-4 w-4" />
                <Send className="h-4 w-4" />
              </div>
              <Bookmark className="h-4 w-4" />
            </div>
            <p
              className={`whitespace-pre-wrap break-words text-xs leading-relaxed ${
                isPlaceholder ? "text-zinc-600" : "text-zinc-200"
              }`}
            >
              <span className="mr-1.5 font-semibold text-zinc-100">
                {displayHandle}
              </span>
              {text}
            </p>
          </div>
        </div>
      )}

      {/* X Card Mockup */}
      {network === "X" && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 shadow-xl">
          <div className="flex gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-xs font-semibold text-zinc-100">
              {initials}
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="truncate font-semibold text-zinc-100">
                  {displayName}
                </span>
                <span className="truncate text-zinc-500">@{displayHandle}</span>
                <span className="text-zinc-600">· ahora</span>
              </div>

              <p
                className={`whitespace-pre-wrap break-words text-[13px] leading-relaxed ${
                  isPlaceholder ? "text-zinc-600" : "text-zinc-100"
                }`}
              >
                {text}
              </p>

              <MediaFrame mediaUrls={mediaUrls} aspectClass="aspect-video" />

              <div className="flex items-center justify-between pt-1 text-zinc-500">
                <MessageCircle className="h-3.5 w-3.5" />
                <Repeat2 className="h-3.5 w-3.5" />
                <Heart className="h-3.5 w-3.5" />
                <Share className="h-3.5 w-3.5" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LinkedIn Card Mockup */}
      {network === "LINKEDIN" && (
        <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-xl">
          <div className="flex items-center gap-3 p-4 pb-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-xs font-semibold text-sky-300 ring-1 ring-sky-500/30">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-zinc-100">
                {displayName}
              </p>
              <p className="truncate text-[11px] text-zinc-500">
                @{displayHandle} · Programado con PulseDeck
              </p>
            </div>
          </div>

          <div className="px-4 pb-3">
            <p
              className={`whitespace-pre-wrap break-words text-xs leading-relaxed ${
                isPlaceholder ? "text-zinc-600" : "text-zinc-200"
              }`}
            >
              {text}
            </p>
          </div>

          {mediaUrls.length > 0 && (
            <MediaFrame mediaUrls={mediaUrls} aspectClass="aspect-[16/10] rounded-none border-x-0" />
          )}

          <div className="grid grid-cols-3 border-t border-zinc-800/80 px-2 py-2.5 text-[11px] text-zinc-400">
            <div className="flex items-center justify-center gap-1.5">
              <ThumbsUp className="h-3.5 w-3.5" />
              <span>Recomendar</span>
            </div>
            <div className="flex items-center justify-center gap-1.5">
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Comentar</span>
            </div>
            <div className="flex items-center justify-center gap-1.5">
              <Share className="h-3.5 w-3.5" />
              <span>Compartir</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
