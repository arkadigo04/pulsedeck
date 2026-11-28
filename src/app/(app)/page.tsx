import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileEdit,
  Pencil,
  Plus,
  Radio,
  Share2,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PLATFORM_CONFIG } from "@/lib/platforms";
import { POST_STATUS_META } from "@/lib/post-ui";
import { getSchedulerStatus } from "@/lib/scheduler";
import { sanitizeAccount, serializePost } from "@/lib/serializers";
import { DashboardPublishButton } from "@/components/DashboardPublishButton";
import { PlatformIcon } from "@/components/PlatformIcon";

export const dynamic = "force-dynamic";

function formatRelativeSchedule(iso: string | null): string {
  if (!iso) return "Sin fecha";
  const target = new Date(iso);
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  const diffMinutes = Math.round(diffMs / 60000);

  if (diffMinutes < -60) {
    return `Atrasado (${target.toLocaleString("es-ES", {
      dateStyle: "short",
      timeStyle: "short",
    })})`;
  }
  if (diffMinutes <= 0) {
    return "En cola inmediata";
  }
  if (diffMinutes < 60) {
    return `En ${diffMinutes} min`;
  }
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) {
    return `En ${diffHours} h`;
  }
  return target.toLocaleString("es-ES", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function DashboardPage() {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    scheduledCount,
    publishedThisMonthCount,
    draftsCount,
    failedCount,
    upcomingRaw,
    recentActivityRaw,
    activeAccountsRaw,
  ] = await Promise.all([
    prisma.post.count({ where: { status: "SCHEDULED" } }),
    prisma.post.count({
      where: {
        status: "PUBLISHED",
        publishedAt: { gte: startOfMonth },
      },
    }),
    prisma.post.count({ where: { status: "DRAFT" } }),
    prisma.post.count({ where: { status: "FAILED" } }),
    prisma.post.findMany({
      where: { status: "SCHEDULED" },
      orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }],
      take: 5,
      include: {
        targets: {
          include: { socialAccount: true },
        },
      },
    }),
    prisma.post.findMany({
      where: { status: { in: ["PUBLISHED", "FAILED"] } },
      orderBy: [{ updatedAt: "desc" }],
      take: 5,
      include: {
        targets: {
          include: { socialAccount: true },
        },
      },
    }),
    prisma.socialAccount.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const upcomingPosts = upcomingRaw.map(serializePost);
  const recentActivity = recentActivityRaw.map(serializePost);
  const activeAccounts = activeAccountsRaw.map(sanitizeAccount);
  const cronStatus = getSchedulerStatus();

  const kpis = [
    {
      label: "Programados",
      value: scheduledCount,
      hint: "Listos en cola",
      icon: CalendarClock,
      cardClass: "border-zinc-800/80 bg-zinc-900/60",
      iconClass: "border-indigo-500/25 bg-indigo-500/10 text-indigo-400",
      valueClass: "text-zinc-100",
    },
    {
      label: "Publicados este mes",
      value: publishedThisMonthCount,
      hint: "Envíos completados",
      icon: CheckCircle2,
      cardClass: "border-zinc-800/80 bg-zinc-900/60",
      iconClass: "border-emerald-500/25 bg-emerald-500/10 text-emerald-400",
      valueClass: "text-zinc-100",
    },
    {
      label: "Borradores",
      value: draftsCount,
      hint: "Pendientes de programar",
      icon: FileEdit,
      cardClass: "border-zinc-800/80 bg-zinc-900/60",
      iconClass: "border-zinc-700 bg-zinc-800 text-zinc-300",
      valueClass: "text-zinc-100",
    },
    {
      label: "Fallidos",
      value: failedCount,
      hint: failedCount > 0 ? "Requieren revisión" : "Sin incidencias",
      icon: AlertTriangle,
      cardClass:
        failedCount > 0
          ? "border-red-500/40 bg-red-500/10"
          : "border-zinc-800/80 bg-zinc-900/60",
      iconClass:
        failedCount > 0
          ? "border-red-500/40 bg-red-500/20 text-red-400"
          : "border-zinc-800 bg-zinc-900 text-zinc-500",
      valueClass: failedCount > 0 ? "text-red-300" : "text-zinc-100",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header + Subtle Cron Indicator */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1 text-[11px] font-medium text-zinc-400">
            <Radio
              className={`h-3 w-3 ${
                cronStatus.active ? "text-emerald-400" : "text-zinc-500"
              }`}
            />
            <span>
              Motor Cron {cronStatus.active ? "activo (60s)" : "en espera"}
              {cronStatus.lastRunAt
                ? ` · última comprobación ${new Date(
                    cronStatus.lastRunAt
                  ).toLocaleTimeString("es-ES", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}`
                : ""}
            </span>
          </div>
          <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-zinc-100">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Control en tiempo real de tus publicaciones programadas, actividad y cuentas.
          </p>
        </div>

        <Link
          href="/compose"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Nuevo Post
        </Link>
      </div>

      {/* 4 KPI Cards (2x2 on mobile, 4 cols on desktop) */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`rounded-2xl border p-4 sm:p-5 transition ${kpi.cardClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-400">
                  {kpi.label}
                </span>
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${kpi.iconClass}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p
                className={`mt-3 text-2xl font-semibold tracking-tight sm:text-3xl ${kpi.valueClass}`}
              >
                {kpi.value}
              </p>
              <p className="mt-1 text-[11px] text-zinc-500 sm:text-xs">
                {kpi.hint}
              </p>
            </div>
          );
        })}
      </section>

      {/* Upcoming + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Próximas publicaciones */}
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-zinc-800/70 px-5 py-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Próximas publicaciones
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
              <CalendarClock className="h-7 w-7 text-zinc-600" />
              <p className="mt-3 text-sm font-medium text-zinc-200">
                No hay publicaciones programadas
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Programa un post desde el compositor para que salga aquí.
              </p>
              <Link
                href="/compose"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Crear publicación
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-800/60">
              {upcomingPosts.map((post) => (
                <li
                  key={post.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                        {formatRelativeSchedule(post.scheduledAt)}
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {post.targets.map((target) => (
                          <span
                            key={target.id}
                            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${
                              PLATFORM_CONFIG[target.socialAccount.platform]
                                .badgeClass
                            }`}
                          >
                            <PlatformIcon
                              platform={target.socialAccount.platform}
                              className="h-2.5 w-2.5"
                            />
                            @{target.socialAccount.handle}
                          </span>
                        ))}
                      </div>
                    </div>

                    <p className="line-clamp-1 text-sm text-zinc-200">
                      {post.content || "[Multimedia]"}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      href={`/compose?id=${post.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:bg-zinc-800"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Editar</span>
                    </Link>
                    <DashboardPublishButton postId={post.id} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Actividad reciente */}
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-zinc-800/70 px-5 py-4">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Actividad reciente
              </h2>
            </div>
            <Link
              href="/calendar"
              className="text-xs font-medium text-zinc-400 transition hover:text-zinc-200"
            >
              Historial →
            </Link>
          </div>

          {recentActivity.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs text-zinc-500">
              Aún no se ha ejecutado ninguna publicación.
            </div>
          ) : (
            <ul className="divide-y divide-zinc-800/60">
              {recentActivity.map((post) => {
                const meta =
                  POST_STATUS_META[post.status] ?? POST_STATUS_META.PUBLISHED;
                return (
                  <li key={post.id} className="space-y-1.5 px-5 py-4">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                        />
                        {meta.label}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {new Date(
                          post.publishedAt ?? post.updatedAt
                        ).toLocaleString("es-ES", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <p className="line-clamp-1 text-xs text-zinc-200">
                      {post.content || "[Multimedia]"}
                    </p>

                    {post.errorMessage && (
                      <p className="line-clamp-1 text-[11px] text-red-400">
                        {post.errorMessage}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Cuentas conectadas */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Cuentas conectadas ({activeAccounts.length})
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/accounts"
              className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
            >
              Gestionar cuentas
            </Link>
            <Link
              href="/compose"
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Nuevo Post
            </Link>
          </div>
        </div>

        {activeAccounts.length === 0 ? (
          <p className="mt-3 text-xs text-zinc-500">
            No tienes cuentas activas todavía. Añade una en{" "}
            <Link href="/accounts" className="text-indigo-400 underline">
              Cuentas y Conectores
            </Link>
            .
          </p>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            {activeAccounts.map((acc) => (
              <Link
                key={acc.id}
                href="/accounts"
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition hover:opacity-90 ${
                  PLATFORM_CONFIG[acc.platform].badgeClass
                }`}
              >
                <PlatformIcon platform={acc.platform} className="h-3.5 w-3.5" />
                <span>{acc.name}</span>
                <span className="opacity-75">@{acc.handle}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
