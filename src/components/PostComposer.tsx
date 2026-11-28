"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, DragEvent, ChangeEvent } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Clock,
  Eye,
  Film,
  ImagePlus,
  Loader2,
  PenSquare,
  Save,
  Upload,
  X,
} from "lucide-react";
import { getRestrictiveLimit, PLATFORM_CONFIG } from "@/lib/platforms";
import type { PublicPost, PublicSocialAccount } from "@/lib/serializers";
import { PlatformIcon } from "@/components/PlatformIcon";
import { PostPreview, type PreviewNetwork } from "@/components/PostPreview";
import { ToastStack, useToasts } from "@/components/Toast";

function toLocalDatetimeValue(isoString: string | null | undefined): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getQuickScheduleValue(preset: "1h" | "tomorrow_9" | "tomorrow_18"): string {
  const date = new Date();
  if (preset === "1h") {
    date.setHours(date.getHours() + 1);
    date.setSeconds(0, 0);
  } else {
    date.setDate(date.getDate() + 1);
    date.setHours(preset === "tomorrow_9" ? 9 : 18, 0, 0, 0);
  }
  return toLocalDatetimeValue(date.toISOString());
}

function isVideoUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return lower.endsWith(".mp4") || lower.endsWith(".mov");
}

function pickInitialPreviewNetwork(accounts: PublicSocialAccount[]): PreviewNetwork {
  for (const acc of accounts) {
    if (acc.platform === "INSTAGRAM" || acc.platform === "X" || acc.platform === "LINKEDIN") {
      return acc.platform;
    }
  }
  return "INSTAGRAM";
}

export function PostComposer({
  accounts,
  initialPost,
  initialDate = null,
}: {
  accounts: PublicSocialAccount[];
  initialPost: PublicPost | null;
  initialDate?: string | null;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialSelectedIds = initialPost
    ? initialPost.targets.map((t) => t.socialAccountId)
    : accounts.length === 1
      ? [accounts[0].id]
      : [];

  const defaultScheduledLocal = initialPost
    ? toLocalDatetimeValue(initialPost.scheduledAt)
    : initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)
      ? `${initialDate}T10:00`
      : "";

  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelectedIds);
  const [content, setContent] = useState(initialPost?.content ?? "");
  const [mediaUrls, setMediaUrls] = useState<string[]>(initialPost?.mediaUrls ?? []);
  const [scheduledLocal, setScheduledLocal] = useState<string>(defaultScheduledLocal);

  const [mobileTab, setMobileTab] = useState<"editor" | "preview">("editor");
  const [previewNetwork, setPreviewNetwork] = useState<PreviewNetwork>(() =>
    pickInitialPreviewNetwork(accounts)
  );

  const [isDragging, setIsDragging] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [submittingMode, setSubmittingMode] = useState<"DRAFT" | "SCHEDULED" | null>(
    null
  );
  const { toasts, pushToast, dismissToast } = useToasts();

  const selectedAccounts = accounts.filter((a) => selectedIds.includes(a.id));
  const { limit: charLimit, platform: limitingPlatform } = getRestrictiveLimit(
    selectedAccounts.map((a) => a.platform)
  );
  const charCount = content.length;
  const isOverLimit = charCount > charLimit;
  const isNearLimit = !isOverLimit && charCount >= Math.floor(charLimit * 0.9);

  function toggleAccount(account: PublicSocialAccount) {
    setSelectedIds((prev) => {
      const exists = prev.includes(account.id);
      const next = exists
        ? prev.filter((id) => id !== account.id)
        : [...prev, account.id];

      if (
        !exists &&
        (account.platform === "INSTAGRAM" ||
          account.platform === "X" ||
          account.platform === "LINKEDIN")
      ) {
        setPreviewNetwork(account.platform);
      }
      return next;
    });
  }

  async function uploadFiles(files: FileList | File[]) {
    const list = Array.from(files);
    if (list.length === 0) return;

    setUploadingCount((c) => c + list.length);

    for (const file of list) {
      try {
        const formData = new FormData();
        formData.append("file", file);

        const response = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        const data = (await response.json()) as {
          url?: string;
          error?: string;
        };

        if (!response.ok || !data.url) {
          pushToast("error", data.error ?? `Error al subir ${file.name}.`);
        } else {
          setMediaUrls((prev) => [...prev, data.url!]);
        }
      } catch {
        pushToast("error", `Error de red al subir ${file.name}.`);
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) {
      void uploadFiles(event.target.files);
      event.target.value = "";
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files) {
      void uploadFiles(event.dataTransfer.files);
    }
  }

  function removeMedia(urlToRemove: string) {
    setMediaUrls((prev) => prev.filter((url) => url !== urlToRemove));
  }

  async function handleSave(targetStatus: "DRAFT" | "SCHEDULED") {
    if (!content.trim() && mediaUrls.length === 0) {
      pushToast("error", "Escribe un texto o sube al menos un archivo media.");
      return;
    }

    if (targetStatus === "SCHEDULED") {
      if (selectedIds.length === 0) {
        pushToast("error", "Selecciona al menos una cuenta destino para programar.");
        return;
      }
      if (!scheduledLocal) {
        pushToast("error", "Elige una fecha y hora para programar la publicación.");
        return;
      }
      if (isOverLimit) {
        pushToast(
          "error",
          `El texto supera el límite de ${charLimit} caracteres (${limitingPlatform}).`
        );
        return;
      }
    }

    let scheduledIso: string | null = null;
    if (scheduledLocal) {
      const parsed = new Date(scheduledLocal);
      if (Number.isNaN(parsed.getTime())) {
        pushToast("error", "La fecha/hora introducida no es válida.");
        return;
      }
      scheduledIso = parsed.toISOString();
    }

    setSubmittingMode(targetStatus);
    try {
      const endpoint = initialPost ? `/api/posts/${initialPost.id}` : "/api/posts";
      const method = initialPost ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: content.trim(),
          mediaUrls,
          status: targetStatus,
          scheduledAt: scheduledIso,
          accountIds: selectedIds,
        }),
      });

      const data = (await response.json()) as {
        post?: PublicPost;
        error?: string;
      };

      if (!response.ok || !data.post) {
        pushToast("error", data.error ?? "No se pudo guardar la publicación.");
        setSubmittingMode(null);
        return;
      }

      pushToast(
        "success",
        targetStatus === "SCHEDULED"
          ? "Publicación programada correctamente."
          : "Borrador guardado correctamente."
      );

      router.push("/calendar");
      router.refresh();
    } catch {
      pushToast("error", "Error de conexión con el servidor.");
      setSubmittingMode(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
            {initialPost ? "Editar Post" : "Crear Post"}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Redacta, adjunta fotos o vídeos y programa en múltiples canales a la vez.
          </p>
        </div>

        {/* Mobile Editor / Preview Tabs */}
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-zinc-900/80 p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab("editor")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
              mobileTab === "editor"
                ? "bg-zinc-800 text-zinc-100"
                : "text-zinc-400"
            }`}
          >
            <PenSquare className="h-3.5 w-3.5" />
            <span>Editor</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("preview")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
              mobileTab === "preview"
                ? "bg-zinc-800 text-zinc-100"
                : "text-zinc-400"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Vista previa</span>
          </button>
        </div>
      </div>

      {/* Empty accounts warning */}
      {accounts.length === 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="text-xs text-amber-200">
              <p className="font-semibold">No tienes cuentas activas conectadas</p>
              <p className="mt-0.5 text-amber-300/80">
                Puedes guardar borradores ahora, pero necesitarás al menos una cuenta activa para programar publicaciones.
              </p>
            </div>
          </div>
          <Link
            href="/accounts"
            className="inline-flex shrink-0 items-center justify-center rounded-xl bg-amber-500/20 px-3.5 py-2 text-xs font-semibold text-amber-200 ring-1 ring-amber-500/30 transition hover:bg-amber-500/30"
          >
            Ir a Cuentas →
          </Link>
        </div>
      )}

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Editor */}
        <div
          className={`space-y-5 lg:col-span-7 ${
            mobileTab === "preview" ? "hidden lg:block" : "block"
          }`}
        >
          {/* Network selector */}
          <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                Cuentas destino
              </span>
              <span className="text-xs text-zinc-500">
                {selectedIds.length} seleccionada{selectedIds.length === 1 ? "" : "s"}
              </span>
            </div>

            {accounts.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {accounts.map((account) => {
                  const selected = selectedIds.includes(account.id);
                  const cfg = PLATFORM_CONFIG[account.platform];
                  return (
                    <button
                      key={account.id}
                      type="button"
                      onClick={() => toggleAccount(account)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        selected
                          ? cfg.pillActiveClass
                          : "border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                      }`}
                    >
                      <PlatformIcon platform={account.platform} className="h-3.5 w-3.5" />
                      <span>@{account.handle}</span>
                      {selected && <Check className="h-3.5 w-3.5" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-zinc-500">
                No hay cuentas activas todavía.{" "}
                <Link href="/accounts" className="text-indigo-400 underline">
                  Añade una aquí
                </Link>
                .
              </p>
            )}
          </section>

          {/* Text editor */}
          <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
            <div className="mb-2.5 flex items-center justify-between">
              <label
                htmlFor="post-content"
                className="text-xs font-medium uppercase tracking-wider text-zinc-400"
              >
                Contenido
              </label>
              <span
                className={`font-mono text-xs ${
                  isOverLimit
                    ? "font-semibold text-red-400"
                    : isNearLimit
                      ? "text-amber-400"
                      : "text-zinc-400"
                }`}
              >
                {charCount} / {charLimit}
                {limitingPlatform ? ` (${PLATFORM_CONFIG[limitingPlatform].shortLabel})` : ""}
              </span>
            </div>

            <textarea
              id="post-content"
              rows={7}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Escribe el copy de tu publicación, hashtags y llamada a la acción..."
              className={`w-full resize-y rounded-xl border bg-zinc-950/80 p-3.5 text-sm leading-relaxed text-zinc-100 placeholder-zinc-600 outline-none transition focus:ring-2 ${
                isOverLimit
                  ? "border-red-500/60 focus:border-red-500 focus:ring-red-500/20"
                  : "border-zinc-800 focus:border-indigo-500/70 focus:ring-indigo-500/20"
              }`}
            />

            {isOverLimit && (
              <p className="mt-2 text-xs text-red-400">
                Has superado el límite máximo permitido por{" "}
                {limitingPlatform ? PLATFORM_CONFIG[limitingPlatform].label : "la red"}.
              </p>
            )}
          </section>

          {/* Media uploader */}
          <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                Multimedia
              </span>
              <span className="text-[11px] text-zinc-500">
                JPG, PNG, WEBP, GIF, MP4, MOV · Máx 50MB
              </span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition ${
                isDragging
                  ? "border-indigo-500 bg-indigo-500/10"
                  : "border-zinc-800 bg-zinc-950/60 hover:border-zinc-700"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />

              {uploadingCount > 0 ? (
                <div className="flex items-center gap-2 text-xs text-indigo-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Subiendo {uploadingCount} archivo(s)...</span>
                </div>
              ) : (
                <>
                  <Upload className="h-5 w-5 text-zinc-500" />
                  <p className="mt-2 text-xs text-zinc-400">
                    Arrastra archivos aquí o{" "}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="font-medium text-indigo-400 hover:text-indigo-300"
                    >
                      selecciona desde tu dispositivo
                    </button>
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Añadir foto o vídeo</span>
                  </button>
                </>
              )}
            </div>

            {mediaUrls.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {mediaUrls.map((url) => (
                  <div
                    key={url}
                    className="group relative aspect-square overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950"
                  >
                    {isVideoUrl(url) ? (
                      <div className="relative h-full w-full">
                        <video
                          src={url}
                          muted
                          playsInline
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-zinc-200">
                          <Film className="h-3 w-3" />
                          Vídeo
                        </span>
                      </div>
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={url}
                        alt="Archivo adjunto"
                        className="h-full w-full object-cover"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => removeMedia(url)}
                      aria-label="Eliminar archivo"
                      className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-zinc-200 backdrop-blur transition hover:bg-red-600 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Scheduling & Actions */}
          <section className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
              <CalendarClock className="h-3.5 w-3.5 text-indigo-400" />
              <span>Programación (hora local)</span>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="datetime-local"
                aria-label="Fecha y hora de publicación"
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950/90 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/20 sm:w-auto sm:min-w-64"
              />

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "1h", label: "En 1 hora" },
                    { id: "tomorrow_9", label: "Mañana 09:00" },
                    { id: "tomorrow_18", label: "Mañana 18:00" },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setScheduledLocal(getQuickScheduleValue(preset.id))}
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800"
                  >
                    <Clock className="h-3 w-3 text-zinc-500" />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2.5 border-t border-zinc-800/70 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={submittingMode !== null || uploadingCount > 0}
                onClick={() => handleSave("DRAFT")}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
              >
                {submittingMode === "DRAFT" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Guardar borrador</span>
              </button>

              <button
                type="button"
                disabled={submittingMode !== null || uploadingCount > 0}
                onClick={() => handleSave("SCHEDULED")}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-50"
              >
                {submittingMode === "SCHEDULED" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CalendarClock className="h-4 w-4" />
                )}
                <span>Programar publicación</span>
              </button>
            </div>
          </section>
        </div>

        {/* Right: Live Preview */}
        <aside
          className={`lg:col-span-5 ${
            mobileTab === "editor" ? "hidden lg:block" : "block"
          }`}
        >
          <div className="sticky top-6 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Eye className="h-4 w-4 text-indigo-400" />
                <span>Vista previa en vivo</span>
              </div>
              <span className="text-[11px] text-zinc-500">Mockup visual</span>
            </div>

            <PostPreview
              network={previewNetwork}
              onNetworkChange={setPreviewNetwork}
              content={content}
              mediaUrls={mediaUrls}
              selectedAccounts={selectedAccounts}
            />
          </div>
        </aside>
      </div>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
