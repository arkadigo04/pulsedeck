import Link from "next/link";
import { ImagePlus, PenSquare, Send, Clock } from "lucide-react";

const PLATFORMS = ["INSTAGRAM", "X", "LINKEDIN", "TIKTOK", "YOUTUBE"];

export default function ComposePage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
            Crear Post
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Redacta contenido, adjunta archivos locales y prográmalo para tus cuentas.
          </p>
        </div>

        <span className="inline-flex w-fit items-center rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
          Editor disponible en Sprint 2
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 lg:col-span-2">
          <div>
            <p className="mb-2.5 text-xs font-medium uppercase tracking-wider text-zinc-400">
              Canales destino
            </p>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((platform) => (
                <span
                  key={platform}
                  className="rounded-lg border border-zinc-800 bg-zinc-950/80 px-3 py-1.5 text-xs font-medium text-zinc-400"
                >
                  {platform}
                </span>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="compose-preview"
              className="mb-2 block text-xs font-medium uppercase tracking-wider text-zinc-400"
            >
              Contenido del post
            </label>
            <textarea
              id="compose-preview"
              disabled
              rows={6}
              placeholder="Escribe aquí el copy de tu publicación, hashtags y menciones..."
              className="w-full resize-none rounded-xl border border-zinc-800 bg-zinc-950/80 p-3.5 text-sm text-zinc-300 placeholder-zinc-600 disabled:cursor-not-allowed disabled:opacity-75"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/70 pt-4">
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs font-medium text-zinc-400 opacity-60"
            >
              <ImagePlus className="h-4 w-4" />
              Subir multimedia (/uploads)
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 opacity-60"
              >
                <Clock className="h-4 w-4" />
                Programar
              </button>
              <button
                type="button"
                disabled
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white opacity-60"
              >
                <Send className="h-4 w-4" />
                Publicar ahora
              </button>
            </div>
          </div>
        </div>

        <aside className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <PenSquare className="h-4 w-4 text-indigo-400" />
            <span>Primeros pasos</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Antes de publicar o programar contenido, asegúrate de dar de alta al menos una cuenta social o webhook en la sección de Cuentas.
          </p>
          <Link
            href="/accounts"
            className="mt-4 inline-flex w-full items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
          >
            Ir a Cuentas y Webhooks
          </Link>
        </aside>
      </div>
    </div>
  );
}
