"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  Pencil,
  RefreshCw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Drawer } from "vaul";
import { isVideoUrl, POST_STATUS_META } from "@/lib/post-ui";
import type { PublicPost } from "@/lib/serializers";
import { useMediaQuery } from "@/lib/use-media-query";
import { PlatformBadge } from "@/components/PlatformIcon";

interface PostDetailModalProps {
  post: PublicPost;
  onClose: () => void;
  onPublished: (updated: PublicPost) => void;
  onDuplicated: (duplicated: PublicPost) => void;
  onDeleted: (postId: string) => void;
  onError: (message: string) => void;
}

export function PostDetailModal({
  post,
  onClose,
  onPublished,
  onDuplicated,
  onDeleted,
  onError,
}: PostDetailModalProps) {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [publishing, setPublishing] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const statusMeta = POST_STATUS_META[post.status] ?? POST_STATUS_META.DRAFT;
  const canPublishNow = post.status !== "PUBLISHED";

  async function handlePublishNow() {
    setPublishing(true);
    try {
      const response = await fetch(`/api/posts/${post.id}/publish`, {
        method: "POST",
      });
      const data = (await response.json()) as {
        post?: PublicPost;
        error?: string;
      };
      if (!response.ok || !data.post) {
        onError(data.error ?? "No se pudo publicar el post.");
        return;
      }
      onPublished(data.post);
    } catch {
      onError("Error de red al intentar publicar.");
    } finally {
      setPublishing(false);
    }
  }

  async function handleDuplicate() {
    setDuplicating(true);
    try {
      const response = await fetch(`/api/posts/${post.id}/duplicate`, {
        method: "POST",
      });
      const data = (await response.json()) as {
        post?: PublicPost;
        error?: string;
      };
      if (!response.ok || !data.post) {
        onError(data.error ?? "No se pudo duplicar el post.");
        return;
      }
      onDuplicated(data.post);
    } catch {
      onError("Error de red al duplicar el post.");
    } finally {
      setDuplicating(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const response = await fetch(`/api/posts/${post.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        onError(data.error ?? "No se pudo eliminar el post.");
        return;
      }
      onDeleted(post.id);
    } catch {
      onError("Error de red al eliminar el post.");
    } finally {
      setDeleting(false);
    }
  }

  const innerContent = (
    <>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-silver px-5 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
            {statusMeta.label}
          </span>
          {post.scheduledAt && (
            <span className="tabular-nums inline-flex items-center gap-1 text-xs text-slate">
              <CalendarClock className="h-3.5 w-3.5 text-stone" />
              {new Date(post.scheduledAt).toLocaleString("es-ES", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle"
          className="kowalski-transition flex h-9 w-9 items-center justify-center rounded-full text-slate hover:bg-paper hover:text-ink active:scale-[0.95]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {post.errorMessage && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#ea4335]/30 bg-[#fef2f2] p-3.5 text-xs text-[#c5221f]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">{post.errorMessage}</p>
          </div>
        )}

        {/* Content */}
        <div className="rounded-xl border border-silver bg-paper/60 p-4">
          <p className="whitespace-pre-wrap break-words text-[14px] leading-[1.6] text-graphite">
            {post.content || (
              <span className="italic text-stone">(Sin texto)</span>
            )}
          </p>
        </div>

        {/* Media gallery */}
        {post.mediaUrls.length > 0 && (
          <div className="space-y-2.5">
            <p className="text-[12px] font-medium text-slate">
              Multimedia <span className="tabular-nums">({post.mediaUrls.length})</span>
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {post.mediaUrls.map((url) => (
                <div
                  key={url}
                  className="aspect-square overflow-hidden rounded-xl border border-silver bg-paper"
                >
                  {isVideoUrl(url) ? (
                    <video
                      src={url}
                      controls
                      playsInline
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={url}
                      alt="Media adjunto"
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Targets individual status */}
        <div className="space-y-2.5">
          <p className="text-[12px] font-medium text-slate">
            Cuentas destino{" "}
            <span className="tabular-nums">({post.targets.length})</span>
          </p>
          {post.targets.length === 0 ? (
            <p className="rounded-xl border border-silver bg-paper/50 px-3.5 py-3 text-xs text-slate">
              Sin cuentas asignadas todavía.
            </p>
          ) : (
            <div className="space-y-2">
              {post.targets.map((target) => {
                const isOk = target.platformStatus === "PUBLISHED";
                const isFail = target.platformStatus === "FAILED";
                return (
                  <div
                    key={target.id}
                    className="rounded-xl border border-silver bg-white p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <PlatformBadge platform={target.socialAccount.platform} />
                        <span className="text-xs font-medium text-graphite">
                          @{target.socialAccount.handle}
                        </span>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                          isOk
                            ? "border-silver bg-paper text-graphite"
                            : isFail
                              ? "border-[#ea4335]/30 bg-[#fef2f2] text-[#c5221f]"
                              : "border-silver bg-paper text-slate"
                        }`}
                      >
                        {isOk ? (
                          <CheckCircle2 className="h-3 w-3 text-[#34a853]" />
                        ) : isFail ? (
                          <AlertCircle className="h-3 w-3 text-[#ea4335]" />
                        ) : (
                          <Clock className="h-3 w-3 text-stone" />
                        )}
                        <span>{target.platformStatus}</span>
                      </span>
                    </div>

                    {target.externalPostId && (
                      <p className="mt-2 font-mono text-[11px] text-slate">
                        ID externo: {target.externalPostId}
                      </p>
                    )}
                    {target.error && (
                      <p className="mt-2 rounded-lg bg-[#fef2f2] px-2.5 py-1.5 text-xs text-[#c5221f]">
                        {target.error}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="safe-bottom flex flex-wrap items-center justify-between gap-2 border-t border-silver bg-white px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/compose?id=${post.id}`}
            className="btn-ghost inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium sm:min-h-[36px]"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Editar</span>
          </Link>

          <button
            type="button"
            onClick={handleDuplicate}
            disabled={duplicating}
            className="btn-ghost inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium disabled:opacity-50 sm:min-h-[36px]"
          >
            {duplicating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>Duplicar</span>
          </button>

          {confirmDelete ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="kowalski-transition min-h-[44px] rounded-full bg-[#c5221f] px-3.5 text-xs font-medium text-white hover:bg-[#a51d1a] active:scale-[0.97] disabled:opacity-50 sm:min-h-[36px]"
              >
                {deleting ? "Eliminando..." : "Confirmar"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="btn-ghost min-h-[44px] rounded-full px-3 text-xs font-medium sm:min-h-[36px]"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="btn-ghost inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-[#c5221f] hover:border-[#ea4335]/40 hover:bg-[#fef2f2] sm:min-h-[36px]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Eliminar</span>
            </button>
          )}
        </div>

        {canPublishNow && (
          <button
            type="button"
            onClick={handlePublishNow}
            disabled={publishing}
            className="btn-ink inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-medium disabled:opacity-50 sm:min-h-[36px]"
          >
            {publishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : post.status === "FAILED" ? (
              <RefreshCw className="h-3.5 w-3.5" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>
              {post.status === "FAILED" ? "Reintentar" : "Publicar ahora"}
            </span>
          </button>
        )}
      </div>
    </>
  );

  if (!isDesktop) {
    return (
      <Drawer.Root open onOpenChange={(open) => !open && onClose()}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-[1px]" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-2xl border-t border-silver bg-white shadow-2xl outline-none">
            <div className="flex justify-center pt-3 pb-1">
              <Drawer.Handle className="h-1.5 w-10 rounded-full bg-silver" />
            </div>
            <Drawer.Title className="sr-only">Detalle de publicación</Drawer.Title>
            {innerContent}
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Detalle de publicación"
      className="fixed inset-0 z-50 flex justify-end bg-ink/25 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col border-l border-silver bg-white"
        style={{ boxShadow: "var(--shadow-sm-2)" }}
      >
        {innerContent}
      </div>
    </div>
  );
}
