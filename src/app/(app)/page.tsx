import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  Pencil,
  Plus,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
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
    return `Atrasado · ${target.toLocaleString("es-ES", {
      dateStyle: "short",
      timeStyle: "short",
    })}`;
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
      hint: "En cola de salida",
      dotClass: "bg-action-blue",
      isAlert: false,
    },
    {
      label: "Publicados este mes",
      value: publishedThisMonthCount,
      hint: "Envíos completados",
      dotClass: "bg-[#34a853]",
      isAlert: false,
    },
    {
      label: "Borradores",
      value: draftsCount,
      hint: "Pendientes de fecha",
      dotClass: "bg-stone",
      isAlert: false,
    },
    {
      label: "Fallidos",
      value: failedCount,
      hint: failedCount > 0 ? "Requieren revisión" : "Sin incidencias",
      dotClass: failedCount > 0 ? "bg-[#ea4335]" : "bg-silver",
      isAlert: failedCount > 0,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Editorial Header + Cron Status Pill */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-silver bg-white px-3 py-1 text-[12px] font-medium text-slate">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                cronStatus.active ? "bg-[#34a853]" : "bg-stone"
              }`}
            />
            <span className="tabular-nums">
              Scheduler {cronStatus.active ? "activo · 60s" : "en espera"}
              {cronStatus.lastRunAt
                ? ` · ${new Date(cronStatus.lastRunAt).toLocaleTimeString(
                    "es-ES",
                    {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    }
                  )}`
                : ""}
            </span>
          </div>

          <h1 className="font-display mt-3 text-[24px] leading-[1.2] text-ink sm:text-[28px]">
            Dashboard
          </h1>
          <p className="mt-1 text-[14px] leading-[1.5] text-slate">
            Resumen operativo de tu cola de publicaciones, historial y canales activos.
          </p>
        </div>

        <Link
          href="/compose"
          className="btn-ink inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-[14px] font-medium"
        >
          <Plus className="h-4 w-4" />
          <span>Nuevo Post</span>
        </Link>
      </header>

      {/* 4 Monochrome KPI Cards (2x2 mobile, 4 cols desktop) */}
      <section
        aria-label="Métricas principales"
        className="grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-4"
      >
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="surface-card flex flex-col justify-between p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-slate">
                {kpi.label}
              </span>
              <span className={`h-2 w-2 rounded-full ${kpi.dotClass}`} />
            </div>

            <p
              className={`font-display tabular-nums mt-4 text-[30px] leading-[1.1] sm:text-[34px] ${
                kpi.isAlert ? "text-[#c5221f]" : "text-ink"
              }`}
            >
              {kpi.value}
            </p>

            <p
              className={`mt-2 text-[12px] ${
                kpi.isAlert ? "font-medium text-[#c5221f]" : "text-stone"
              }`}
            >
              {kpi.hint}
            </p>
          </div>
        ))}
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Próximas publicaciones */}
        <section className="surface-card overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-silver/80 px-5 py-4 sm:px-6">
            <div>
              <h2 className="font-display text-[18px] leading-[1.3] text-ink">
                Próximas publicaciones
              </h2>
            </div>
            <Link
              href="/calendar"
              className="kowalski-transition inline-flex min-h-[36px] items-center gap-1 text-[13px] font-medium text-action-blue hover:opacity-80"
            >
              <span>Ver calendario</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {upcomingPosts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-slate">
                <Calendar className="h-4 w-4" />
              </div>
              <p className="mt-3 text-[14px] font-medium text-graphite">
                No hay publicaciones programadas
              </p>
              <p className="mt-1 max-w-xs text-[13px] text-slate">
                Redacta y programa tu siguiente contenido para verlo en la cola.
              </p>
              <Link
                href="/compose"
                className="btn-ink mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-[13px] font-medium"
              >
                <Plus className="h-4 w-4" />
                <span>Crear publicación</span>
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-silver/70">
              {upcomingPosts.map((post) => (
                <li
                  key={post.id}
                  className="kowalski-transition flex flex-col gap-3 px-5 py-4 hover:bg-paper/45 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full bg-info-banner px-2.5 py-0.5 text-[11px] font-medium text-[#007acc]">
                        <span className="h-1.5 w-1.5 rounded-full bg-action-blue" />
                        {formatRelativeSchedule(post.scheduledAt)}
                      </span>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {post.targets.map((target) => (
                          <span
                            key={target.id}
                            className="inline-flex items-center gap-1 rounded-full border border-silver bg-paper px-2 py-0.5 text-[11px] font-medium text-graphite"
                          >
                            <PlatformIcon
                              platform={target.socialAccount.platform}
                              className="h-3 w-3 text-graphite"
                            />
                            <span>@{target.socialAccount.handle}</span>
                          </span>
                        ))}
                      </div>
                    </div>

                    <p className="line-clamp-1 text-[14px] text-graphite">
                      {post.content || "[Publicación multimedia]"}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      href={`/compose?id=${post.id}`}
                      className="btn-ghost inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-medium sm:min-h-[34px]"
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
        <section className="surface-card overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-silver/80 px-5 py-4 sm:px-6">
            <h2 className="font-display text-[18px] leading-[1.3] text-ink">
              Actividad reciente
            </h2>
            <Link
              href="/calendar"
              className="kowalski-transition inline-flex min-h-[36px] items-center gap-1 text-[13px] font-medium text-slate hover:text-ink"
            >
              <span>Historial</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentActivity.length === 0 ? (
            <div className="px-6 py-14 text-center text-[13px] text-slate">
              Todavía no se ha ejecutado ninguna publicación.
            </div>
          ) : (
            <ul className="divide-y divide-silver/70">
              {recentActivity.map((post) => {
                const meta =
                  POST_STATUS_META[post.status] ?? POST_STATUS_META.PUBLISHED;
                return (
                  <li
                    key={post.id}
                    className="kowalski-transition space-y-1.5 px-5 py-4 hover:bg-paper/45 sm:px-6"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                        {meta.label}
                      </span>

                      <span className="tabular-nums text-[12px] text-stone">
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

                    <p className="line-clamp-1 text-[13px] text-graphite">
                      {post.content || "[Publicación multimedia]"}
                    </p>

                    {post.errorMessage && (
                      <p className="line-clamp-1 text-[12px] text-[#c5221f]">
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
      <section className="surface-card p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-[18px] leading-[1.3] text-ink">
              Cuentas conectadas{" "}
              <span className="tabular-nums text-slate">
                ({activeAccounts.length})
              </span>
            </h2>
            <p className="mt-0.5 text-[13px] text-slate">
              Canales activos listos para publicar mediante API nativa o webhook.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/accounts"
              className="btn-ghost inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-xs font-medium sm:min-h-[36px]"
            >
              Gestionar cuentas
            </Link>
            <Link
              href="/compose"
              className="btn-ink inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 text-xs font-medium sm:min-h-[36px]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nuevo Post</span>
            </Link>
          </div>
        </div>

        {activeAccounts.length === 0 ? (
          <p className="mt-4 text-[13px] text-slate">
            No hay cuentas activas todavía.{" "}
            <Link
              href="/accounts"
              className="font-medium text-action-blue hover:underline"
            >
              Configura tu primera cuenta
            </Link>
            .
          </p>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            {activeAccounts.map((acc) => (
              <Link
                key={acc.id}
                href="/accounts"
                className="kowalski-transition inline-flex min-h-[36px] items-center gap-2 rounded-full border border-silver bg-paper px-3.5 py-1.5 text-xs font-medium text-graphite hover:border-stone/40 hover:bg-white active:scale-[0.97]"
              >
                <PlatformIcon
                  platform={acc.platform}
                  className="h-3.5 w-3.5 text-ink"
                />
                <span>{acc.name}</span>
                <span className="text-slate">@{acc.handle}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
