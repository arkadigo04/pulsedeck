import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  PenSquare,
  Radio,
  Share2,
  Sparkles,
} from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [activeAccountsCount, scheduledCount, publishedCount, upcomingPosts] =
    await Promise.all([
      prisma.socialAccount.count({ where: { isActive: true } }),
      prisma.post.count({ where: { status: "SCHEDULED" } }),
      prisma.post.count({ where: { status: "PUBLISHED" } }),
      prisma.post.findMany({
        where: { status: { in: ["SCHEDULED", "DRAFT"] } },
        orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }],
        take: 5,
        include: {
          targets: {
            include: { socialAccount: true },
          },
        },
      }),
    ]);

  const metrics = [
    {
      label: "Posts programados",
      value: scheduledCount,
      hint: "En cola de publicación",
      icon: CalendarClock,
      accent: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
    },
    {
      label: "Publicados",
      value: publishedCount,
      hint: "Historial acumulado",
      icon: CheckCircle2,
      accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      label: "Cuentas activas",
      value: activeAccountsCount,
      hint: "Redes conectadas",
      icon: Share2,
      accent: "text-sky-400 bg-sky-500/10 border-sky-500/20",
    },
    {
      label: "Estado del motor",
      value: "Online",
      hint: "SQLite + Self-hosted",
      icon: Radio,
      accent: "text-violet-400 bg-violet-500/10 border-violet-500/20",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/80 px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
            <Sparkles className="h-3 w-3 text-indigo-400" />
            Sprint 1 · Base operativa
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-100">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Resumen general de tus publicaciones, cola programada y canales conectados.
          </p>
        </div>

        <Link
          href="/compose"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
        >
          <PenSquare className="h-4 w-4" />
          Nuevo Post
        </Link>
      </div>

      {/* Metrics Grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div
              key={metric.label}
              className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-5 transition hover:border-zinc-700/80"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">
                  {metric.label}
                </span>
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border ${metric.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-zinc-100">
                {metric.value}
              </p>
              <p className="mt-1 text-xs text-zinc-500">{metric.hint}</p>
            </div>
          );
        })}
      </section>

      {/* Upcoming Posts */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50">
        <div className="flex items-center justify-between border-b border-zinc-800/70 px-5 py-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Próximos posts
            </h2>
          </div>
          <Link
            href="/calendar"
            className="text-xs font-medium text-indigo-400 transition hover:text-indigo-300"
          >
            Ver calendario →
          </Link>
        </div>

        {upcomingPosts.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900">
              <CalendarClock className="h-5 w-5 text-zinc-500" />
            </div>
            <h3 className="mt-3 text-sm font-medium text-zinc-200">
              Todavía no hay publicaciones programadas
            </h3>
            <p className="mt-1 max-w-sm text-xs text-zinc-500">
              Conecta tus primeras cuentas o redacta un borrador para verlo aparecer en tu cola de programación.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/accounts"
                className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
              >
                Configurar cuentas
              </Link>
              <Link
                href="/compose"
                className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-500"
              >
                Crear primer post
              </Link>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-800/60">
            {upcomingPosts.map((post) => (
              <li
                key={post.id}
                className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm text-zinc-200">{post.content}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                    <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                      {post.status}
                    </span>
                    {post.scheduledAt && (
                      <span>
                        {new Date(post.scheduledAt).toLocaleString("es-ES", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    )}
                    {post.targets.length > 0 && (
                      <span>
                        · {post.targets.map((t) => t.socialAccount.platform).join(", ")}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
