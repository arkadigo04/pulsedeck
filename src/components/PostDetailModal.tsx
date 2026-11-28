"use client";

import Link from "next/link";
import { useState } from "react";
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
import { isVideoUrl, POST_STATUS_META } from "@/lib/post-ui";
import type { PublicPost } from "@/lib/serializers";
import { PlatformBadge } from "@/components/PlatformIcon";

export function PostDetailModal({
  post,
  onClose,
  onPublished,
  onDuplicated,
  onDeleted,
  onError,
}: {
  post: PublicPost;
  onClose: () => void;
  onPublished: (updated: PublicPost) => void;
  onDuplicated: (duplicated: PublicPost) => void;
  onDeleted: (postId: string) => void;
  onError: (message: string) => void;
}) {
  const [publishing, setPublishing] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Detalle de publicación"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="safe-bottom flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
            {post.scheduledAt && (
              <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                <CalendarClock className="h-3.5 w-3.5 text-zinc-500" />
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
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-900 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Global error summary */}
          {post.errorMessage && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <p className="leading-relaxed">{post.errorMessage}</p>
            </div>
          )}

          {/* Content */}
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-4">
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-100">
              {post.content || (
                <span className="italic text-zinc-500">(Sin texto)</span>
              )}
            </p>
          </div>

          {/* Media gallery */}
          {post.mediaUrls.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                Multimedia ({post.mediaUrls.length})
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {post.mediaUrls.map((url) => (
                  <div
                    key={url}
                    className="aspect-square overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900"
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
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Cuentas destino ({post.targets.length})
            </p>
            {post.targets.length === 0 ? (
              <p className="rounded-xl border border-zinc-800/70 bg-zinc-900/40 px-3.5 py-3 text-xs text-zinc-500">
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
                      className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <PlatformBadge platform={target.socialAccount.platform} />
                          <span className="text-xs font-medium text-zinc-200">
                            @{target.socialAccount.handle}
                          </span>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            isOk
                              ? "bg-emerald-500/15 text-emerald-300"
                              : isFail
                                ? "bg-red-500/15 text-red-300"
                                : "bg-zinc-800 text-zinc-400"
                          }`}
                        >
                          {isOk ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : isFail ? (
                            <AlertCircle className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          <span>{target.platformStatus}</span>
                        </span>
                      </div>

                      {target.externalPostId && (
                        <p className="mt-1.5 font-mono text-[11px] text-zinc-500">
                          ID externo: {target.externalPostId}
                        </p>
                      )}
                      {target.error && (
                        <p className="mt-1.5 text-xs text-red-400">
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 bg-zinc-950 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/compose?id=${post.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Editar</span>
            </Link>

            <button
              type="button"
              onClick={handleDuplicate}
              disabled={duplicating}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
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
                  className="rounded-xl bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-500 disabled:opacity-50"
                >
                  {deleting ? "Eliminando..." : "Confirmar"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-400 hover:text-zinc-200"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-red-400 transition hover:border-red-500/30 hover:bg-red-500/10"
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-50"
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
      </div>
    </div>
  );
}
