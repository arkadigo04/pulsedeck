"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, DragEvent, ChangeEvent, KeyboardEvent } from "react";
import {
  AlertCircle,
  CalendarClock,
  Check,
  Clock,
  Eye,
  Film,
  ImagePlus,
  Loader2,
  PenLine,
  Save,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getRestrictiveLimit, PLATFORM_CONFIG } from "@/lib/platforms";
import { isVideoUrl } from "@/lib/post-ui";
import type { PublicPost, PublicSocialAccount } from "@/lib/serializers";
import { PlatformIcon } from "@/components/PlatformIcon";
import { PostPreview, type PreviewNetwork } from "@/components/PostPreview";

function toLocalDatetimeValue(isoString: string | null | undefined): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getQuickScheduleValue(
  preset: "1h" | "tomorrow_9" | "tomorrow_18"
): string {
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

function pickInitialPreviewNetwork(
  accounts: PublicSocialAccount[]
): PreviewNetwork {
  for (const acc of accounts) {
    if (
      acc.platform === "INSTAGRAM" ||
      acc.platform === "X" ||
      acc.platform === "LINKEDIN"
    ) {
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
  const [mediaUrls, setMediaUrls] = useState<string[]>(
    initialPost?.mediaUrls ?? []
  );
  const [scheduledLocal, setScheduledLocal] = useState<string>(
    defaultScheduledLocal
  );

  const [mobileTab, setMobileTab] = useState<"editor" | "preview">("editor");
  const [previewNetwork, setPreviewNetwork] = useState<PreviewNetwork>(() =>
    pickInitialPreviewNetwork(accounts)
  );

  const [isDragging, setIsDragging] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [submittingMode, setSubmittingMode] = useState<
    "DRAFT" | "SCHEDULED" | null
  >(null);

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
          toast.error(data.error ?? `Error al subir ${file.name}.`);
        } else {
          setMediaUrls((prev) => [...prev, data.url!]);
          toast.success(`${file.name} adjuntado.`);
        }
      } catch {
        toast.error(`Error de red al subir ${file.name}.`);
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
      toast.error("Escribe un texto o sube al menos un archivo media.");
      return;
    }

    if (targetStatus === "SCHEDULED") {
      if (selectedIds.length === 0) {
        toast.error("Selecciona al menos una cuenta destino para programar.");
        return;
      }
      if (!scheduledLocal) {
        toast.error("Elige una fecha y hora para programar la publicación.");
        return;
      }
      if (isOverLimit) {
        toast.error(
          `El texto supera el límite de ${charLimit} caracteres (${limitingPlatform}).`
        );
        return;
      }
    }

    let scheduledIso: string | null = null;
    if (scheduledLocal) {
      const parsed = new Date(scheduledLocal);
      if (Number.isNaN(parsed.getTime())) {
        toast.error("La fecha/hora introducida no es válida.");
        return;
      }
      scheduledIso = parsed.toISOString();
    }

    setSubmittingMode(targetStatus);
    try {
      const endpoint = initialPost
        ? `/api/posts/${initialPost.id}`
        : "/api/posts";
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
        toast.error(data.error ?? "No se pudo guardar la publicación.");
        setSubmittingMode(null);
        return;
      }

      toast.success(
        targetStatus === "SCHEDULED"
          ? "Publicación programada correctamente."
          : "Borrador guardado correctamente."
      );

      router.push("/calendar");
      router.refresh();
    } catch {
      toast.error("Error de conexión con el servidor.");
      setSubmittingMode(null);
    }
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      if (submittingMode !== null || uploadingCount > 0) return;
      const preferredStatus =
        scheduledLocal && selectedIds.length > 0 ? "SCHEDULED" : "DRAFT";
      void handleSave(preferredStatus);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[24px] leading-[1.2] text-ink sm:text-[28px]">
            {initialPost ? "Editar Post" : "Crear Post"}
          </h1>
          <p className="mt-1 text-[14px] text-slate">
            Estudio de redacción multi-red con vista previa en vivo.
          </p>
        </div>

        {/* Mobile Editor / Preview Pill Toggle */}
        <div className="grid grid-cols-2 rounded-full border border-silver bg-white p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab("editor")}
            className={`kowalski-transition flex min-h-[40px] items-center justify-center gap-1.5 rounded-full text-xs font-medium active:scale-[0.97] ${
              mobileTab === "editor"
                ? "bg-ink text-white"
                : "text-slate hover:text-graphite"
            }`}
          >
            <PenLine className="h-3.5 w-3.5" />
            <span>Editor</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("preview")}
            className={`kowalski-transition flex min-h-[40px] items-center justify-center gap-1.5 rounded-full text-xs font-medium active:scale-[0.97] ${
              mobileTab === "preview"
                ? "bg-ink text-white"
                : "text-slate hover:text-graphite"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Vista previa</span>
          </button>
        </div>
      </header>

      {/* Empty accounts informational banner */}
      {accounts.length === 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#0099ff]/25 bg-info-banner p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs text-graphite">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-action-blue" />
            <div>
              <p className="font-semibold text-ink">
                No tienes cuentas activas conectadas
              </p>
              <p className="mt-0.5 text-slate">
                Puedes guardar borradores, pero necesitarás al menos una cuenta activa para programar envíos.
              </p>
            </div>
          </div>
          <Link
            href="/accounts"
            className="btn-ghost inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-white px-4 text-xs font-medium sm:min-h-[36px]"
          >
            Ir a Cuentas →
          </Link>
        </div>
      )}

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Writing Studio */}
        <div
          className={`space-y-4 lg:col-span-7 ${
            mobileTab === "preview" ? "hidden lg:block" : "block"
          }`}
        >
          {/* Account selector pills */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-slate">
                Cuentas destino
              </span>
              <span className="tabular-nums text-[12px] text-stone">
                {selectedIds.length} seleccionada
                {selectedIds.length === 1 ? "" : "s"}
              </span>
            </div>

            {accounts.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {accounts.map((account) => {
                  const selected = selectedIds.includes(account.id);
                  return (
                    <button
                      key={account.id}
                      type="button"
                      onClick={() => toggleAccount(account)}
                      className={`kowalski-transition inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3.5 text-xs font-medium active:scale-[0.97] sm:min-h-[34px] ${
                        selected
                          ? "border-ink bg-ink text-white"
                          : "border-silver bg-white text-graphite hover:border-stone/60"
                      }`}
                    >
                      <PlatformIcon
                        platform={account.platform}
                        className="h-3.5 w-3.5"
                      />
                      <span>@{account.handle}</span>
                      {selected && <Check className="h-3.5 w-3.5" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate">
                No hay cuentas activas todavía.{" "}
                <Link
                  href="/accounts"
                  className="font-medium text-action-blue hover:underline"
                >
                  Añade una aquí
                </Link>
                .
              </p>
            )}
          </div>

          {/* Writing Studio Card */}
          <section
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`surface-card overflow-hidden transition-shadow ${
              isDragging ? "ring-2 ring-action-blue/60" : ""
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

            <div className="p-4 sm:p-6">
              <textarea
                id="post-content"
                aria-label="Contenido del post"
                rows={8}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                placeholder="Escribe tu publicación aquí... Arrastra fotos o vídeos encima si quieres adjuntar media."
                className="w-full resize-y bg-transparent text-base leading-[1.6] text-graphite placeholder-stone outline-none sm:text-[15px]"
              />

              {isOverLimit && (
                <p className="mt-2 text-xs font-medium text-[#c5221f]">
                  Supera el límite máximo de {charLimit} caracteres para{" "}
                  {limitingPlatform
                    ? PLATFORM_CONFIG[limitingPlatform].label
                    : "la red"}
                  .
                </p>
              )}

              {/* Attached Media Grid */}
              {mediaUrls.length > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-silver/70 pt-4 sm:grid-cols-3">
                  {mediaUrls.map((url) => (
                    <div
                      key={url}
                      className="group relative aspect-square overflow-hidden rounded-xl border border-silver bg-paper"
                    >
                      {isVideoUrl(url) ? (
                        <div className="relative h-full w-full">
                          <video
                            src={url}
                            muted
                            playsInline
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-ink/80 px-2 py-0.5 text-[10px] font-medium text-white">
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
                        className="kowalski-transition absolute top-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-ink/80 text-white backdrop-blur-sm hover:bg-[#c5221f] active:scale-[0.92] sm:h-7 sm:w-7"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Studio Bottom Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-silver/80 bg-paper/55 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingCount > 0}
                  className="btn-ghost inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-medium disabled:opacity-50 sm:min-h-[34px]"
                >
                  {uploadingCount > 0 ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {uploadingCount > 0
                      ? `Subiendo (${uploadingCount})...`
                      : "Adjuntar media"}
                  </span>
                </button>
                <span className="hidden text-[11px] text-stone sm:inline">
                  JPG, PNG, WEBP, GIF, MP4, MOV · Máx 50MB
                </span>
              </div>

              <span
                className={`tabular-nums text-xs font-medium ${
                  isOverLimit
                    ? "text-[#c5221f]"
                    : isNearLimit
                      ? "text-[#b45309]"
                      : "text-slate"
                }`}
              >
                {charCount} / {charLimit}
                {limitingPlatform
                  ? ` (${PLATFORM_CONFIG[limitingPlatform].shortLabel})`
                  : ""}
              </span>
            </div>
          </section>

          {/* Scheduling & Actions Card */}
          <section className="surface-card space-y-4 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label
                  htmlFor="schedule-input"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate"
                >
                  <CalendarClock className="h-3.5 w-3.5 text-ink" />
                  <span>Fecha y hora</span>
                </label>

                <input
                  id="schedule-input"
                  type="datetime-local"
                  value={scheduledLocal}
                  onChange={(e) => setScheduledLocal(e.target.value)}
                  className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white px-3 text-base text-graphite outline-none focus:border-ink sm:min-h-[38px] sm:w-auto sm:min-w-60 sm:text-[14px]"
                />
              </div>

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
                    onClick={() =>
                      setScheduledLocal(getQuickScheduleValue(preset.id))
                    }
                    className="btn-ghost inline-flex min-h-[36px] items-center gap-1 rounded-full bg-paper/60 px-3 text-xs font-medium text-graphite sm:min-h-[32px]"
                  >
                    <Clock className="h-3 w-3 text-stone" />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2.5 border-t border-silver/80 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="hidden text-[11px] text-stone sm:inline">
                Atajo: <kbd className="rounded border border-silver bg-paper px-1.5 py-0.5 font-mono text-[10px]">⌘/Ctrl + ↵</kbd> para guardar
              </span>

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  disabled={submittingMode !== null || uploadingCount > 0}
                  onClick={() => handleSave("DRAFT")}
                  className="btn-ghost inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-[13px] font-medium disabled:opacity-50"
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
                  className="btn-ink inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-6 text-[13px] font-medium disabled:opacity-50"
                >
                  {submittingMode === "SCHEDULED" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CalendarClock className="h-4 w-4" />
                  )}
                  <span>Programar publicación</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right: Live Preview */}
        <aside
          className={`lg:col-span-5 ${
            mobileTab === "editor" ? "hidden lg:block" : "block"
          }`}
        >
          <div className="surface-card sticky top-6 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-[17px] text-ink">
                Vista previa
              </h2>
              <span className="text-[11px] text-stone">Tiempo real</span>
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
    </div>
  );
}
