import { Plus, Share2, Webhook } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { SOCIAL_PLATFORMS } from "@/lib/types";

export const dynamic = "force-dynamic";

const PLATFORM_META: Record<
  string,
  { label: string; badge: string; description: string }
> = {
  INSTAGRAM: {
    label: "Instagram",
    badge: "bg-pink-500/10 text-pink-400 border-pink-500/20",
    description: "Reels, carruseles y publicaciones de feed vía Graph API o webhook.",
  },
  X: {
    label: "X (Twitter)",
    badge: "bg-zinc-700/30 text-zinc-200 border-zinc-700",
    description: "Posts cortos, hilos y multimedia programados.",
  },
  LINKEDIN: {
    label: "LinkedIn",
    badge: "bg-sky-500/10 text-sky-400 border-sky-500/20",
    description: "Actualizaciones de perfil personal o página de empresa.",
  },
  TIKTOK: {
    label: "TikTok",
    badge: "bg-teal-500/10 text-teal-400 border-teal-500/20",
    description: "Vídeos verticales y automatización mediante webhook.",
  },
  YOUTUBE: {
    label: "YouTube",
    badge: "bg-red-500/10 text-red-400 border-red-500/20",
    description: "Shorts y publicaciones programadas para tu canal.",
  },
};

export default async function AccountsPage() {
  const accounts = await prisma.socialAccount.findMany({
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
            Cuentas y Webhooks
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Gestiona las cuentas conectadas, tokens de acceso y webhooks de publicación.
          </p>
        </div>

        <button
          type="button"
          disabled
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-400 opacity-70"
        >
          <Plus className="h-4 w-4" />
          Conectar cuenta (Sprint 2)
        </button>
      </div>

      {/* Connected accounts summary */}
      <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Share2 className="h-4 w-4 text-indigo-400" />
            <span>Cuentas configuradas ({accounts.length})</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
            <Webhook className="h-3.5 w-3.5" />
            n8n / Make / API directa
          </span>
        </div>

        {accounts.length === 0 ? (
          <p className="mt-3 text-xs text-zinc-500">
            Aún no hay cuentas registradas en la base de datos SQLite. En el próximo sprint podrás añadir credenciales y URLs de webhook desde aquí.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-zinc-800/70">
            {accounts.map((account) => (
              <li
                key={account.id}
                className="flex items-center justify-between py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-zinc-200">{account.name}</p>
                  <p className="text-xs text-zinc-500">
                    {account.platform} · @{account.handle}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    account.isActive
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "bg-zinc-800 text-zinc-400"
                  }`}
                >
                  {account.isActive ? "Activa" : "Pausada"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Supported platforms */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SOCIAL_PLATFORMS.map((platform) => {
          const info = PLATFORM_META[platform];
          return (
            <div
              key={platform}
              className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5"
            >
              <span
                className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-semibold ${info.badge}`}
              >
                {info.label}
              </span>
              <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                {info.description}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
