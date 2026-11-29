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
import { isVideoUrl } from "@/lib/post-ui";
import type { PublicSocialAccount } from "@/lib/serializers";
import { PlatformIcon } from "@/components/PlatformIcon";

export type PreviewNetwork = "INSTAGRAM" | "X" | "LINKEDIN";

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
    <div
      className={`relative overflow-hidden rounded-xl border border-silver bg-paper ${aspectClass}`}
    >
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
        <span className="tabular-nums absolute right-2.5 bottom-2.5 rounded-full bg-ink/85 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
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
      <div className="grid grid-cols-3 gap-1 rounded-full border border-silver bg-paper p-1">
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
              className={`kowalski-transition flex min-h-[36px] items-center justify-center gap-1.5 rounded-full text-xs font-medium active:scale-[0.97] ${
                active
                  ? "bg-white text-ink shadow-sm"
                  : "text-slate hover:text-graphite"
              }`}
            >
              <PlatformIcon platform={tab.id} className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Instagram Light Card Mockup */}
      {network === "INSTAGRAM" && (
        <div className="overflow-hidden rounded-xl border border-silver bg-white">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-silver bg-paper text-[11px] font-semibold text-ink">
                {initials}
              </div>
              <div>
                <p className="text-xs font-semibold text-ink">{displayHandle}</p>
                <p className="text-[11px] text-slate">{displayName}</p>
              </div>
            </div>
            <MoreHorizontal className="h-4 w-4 text-stone" />
          </div>

          {mediaUrls.length > 0 ? (
            <MediaFrame
              mediaUrls={mediaUrls}
              aspectClass="aspect-square rounded-none border-x-0"
            />
          ) : (
            <div className="flex aspect-square items-center justify-center border-y border-silver bg-paper/70 text-xs text-stone">
              Sin imagen o vídeo adjunto
            </div>
          )}

          <div className="space-y-2.5 p-4">
            <div className="flex items-center justify-between text-graphite">
              <div className="flex items-center gap-3.5">
                <Heart className="h-4 w-4" />
                <MessageCircle className="h-4 w-4" />
                <Send className="h-4 w-4" />
              </div>
              <Bookmark className="h-4 w-4" />
            </div>
            <p
              className={`whitespace-pre-wrap break-words text-xs leading-relaxed ${
                isPlaceholder ? "text-stone" : "text-graphite"
              }`}
            >
              <span className="mr-1.5 font-semibold text-ink">
                {displayHandle}
              </span>
              {text}
            </p>
          </div>
        </div>
      )}

      {/* X Light Card Mockup */}
      {network === "X" && (
        <div className="rounded-xl border border-silver bg-white p-4">
          <div className="flex gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">
              {initials}
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="truncate font-semibold text-ink">
                  {displayName}
                </span>
                <span className="truncate text-slate">@{displayHandle}</span>
                <span className="text-stone">· ahora</span>
              </div>

              <p
                className={`whitespace-pre-wrap break-words text-[13px] leading-relaxed ${
                  isPlaceholder ? "text-stone" : "text-graphite"
                }`}
              >
                {text}
              </p>

              <MediaFrame mediaUrls={mediaUrls} aspectClass="aspect-video" />

              <div className="flex items-center justify-between pt-1 text-slate">
                <MessageCircle className="h-3.5 w-3.5" />
                <Repeat2 className="h-3.5 w-3.5" />
                <Heart className="h-3.5 w-3.5" />
                <Share className="h-3.5 w-3.5" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LinkedIn Light Card Mockup */}
      {network === "LINKEDIN" && (
        <div className="overflow-hidden rounded-xl border border-silver bg-white">
          <div className="flex items-center gap-3 p-4 pb-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-silver bg-paper text-xs font-semibold text-ink">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-ink">
                {displayName}
              </p>
              <p className="truncate text-[11px] text-slate">
                @{displayHandle} · Programado con PulseDeck
              </p>
            </div>
          </div>

          <div className="px-4 pb-3">
            <p
              className={`whitespace-pre-wrap break-words text-xs leading-relaxed ${
                isPlaceholder ? "text-stone" : "text-graphite"
              }`}
            >
              {text}
            </p>
          </div>

          {mediaUrls.length > 0 && (
            <MediaFrame
              mediaUrls={mediaUrls}
              aspectClass="aspect-[16/10] rounded-none border-x-0"
            />
          )}

          <div className="grid grid-cols-3 border-t border-silver px-2 py-2.5 text-[11px] text-slate">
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
