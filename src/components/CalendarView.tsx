"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  ListOrdered,
  Plus,
} from "lucide-react";
import { PLATFORM_CONFIG } from "@/lib/platforms";
import {
  formatTimeShort,
  POST_STATUS_META,
  toLocalDateKey,
} from "@/lib/post-ui";
import type { PublicPost, PublicSocialAccount } from "@/lib/serializers";
import type { PostStatus } from "@/lib/types";
import { PlatformIcon } from "@/components/PlatformIcon";
import { PostDetailModal } from "@/components/PostDetailModal";
import { ToastStack, useToasts } from "@/components/Toast";

const WEEKDAYS_MON_FIRST = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const STATUS_FILTERS: { id: "ALL" | PostStatus; label: string }[] = [
  { id: "ALL", label: "Todos" },
  { id: "SCHEDULED", label: "Programados" },
  { id: "DRAFT", label: "Borradores" },
  { id: "PUBLISHED", label: "Publicados" },
  { id: "FAILED", label: "Fallidos" },
];

function getPostAnchorIso(post: PublicPost): string {
  return post.scheduledAt ?? post.publishedAt ?? post.createdAt;
}

function getMonthGridDays(year: number, monthIndex: number) {
  const firstOfMonth = new Date(year, monthIndex, 1);
  // JS getDay(): Sun=0, Mon=1..Sat=6 -> Mon-first offset 0..6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(year, monthIndex, 1 - startOffset);

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: { date: Date; key: string; inCurrentMonth: boolean }[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const d = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i
    );
    cells.push({
      date: d,
      key: toLocalDateKey(d),
      inCurrentMonth: d.getMonth() === monthIndex,
    });
  }
  return cells;
}

function formatQueueDayHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const todayKey = toLocalDateKey(new Date());
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowKey = toLocalDateKey(tomorrow);

  const formatted = date.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  if (dateKey === todayKey) return `Hoy · ${formatted}`;
  if (dateKey === tomorrowKey) return `Mañana · ${formatted}`;
  return formatted;
}

export function CalendarView({
  initialPosts,
  accounts,
}: {
  initialPosts: PublicPost[];
  accounts: PublicSocialAccount[];
}) {
  const [posts, setPosts] = useState<PublicPost[]>(initialPosts);
  const [viewMode, setViewMode] = useState<"calendar" | "queue">("calendar");
  const [statusFilter, setStatusFilter] = useState<"ALL" | PostStatus>("ALL");
  const [accountFilter, setAccountFilter] = useState<string>("ALL");

  const [todayDate] = useState(() => new Date());
  const todayKey = toLocalDateKey(todayDate);
  const [cursorMonth, setCursorMonth] = useState(
    () => new Date(todayDate.getFullYear(), todayDate.getMonth(), 1)
  );
  const [selectedDayKey, setSelectedDayKey] = useState<string>(todayKey);
  const [activePost, setActivePost] = useState<PublicPost | null>(null);

  const { toasts, pushToast, dismissToast } = useToasts();

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      if (statusFilter !== "ALL" && post.status !== statusFilter) {
        return false;
      }
      if (accountFilter !== "ALL") {
        const hasAccount = post.targets.some(
          (t) => t.socialAccountId === accountFilter
        );
        if (!hasAccount) return false;
      }
      return true;
    });
  }, [posts, statusFilter, accountFilter]);

  const postsByDay = useMemo(() => {
    const map = new Map<string, PublicPost[]>();
    for (const post of filteredPosts) {
      const key = toLocalDateKey(new Date(getPostAnchorIso(post)));
      const list = map.get(key) ?? [];
      list.push(post);
      map.set(key, list);
    }
    for (const [k, list] of map.entries()) {
      list.sort(
        (a, b) =>
          new Date(getPostAnchorIso(a)).getTime() -
          new Date(getPostAnchorIso(b)).getTime()
      );
      map.set(k, list);
    }
    return map;
  }, [filteredPosts]);

  const queueGroups = useMemo(() => {
    const sorted = [...filteredPosts].sort(
      (a, b) =>
        new Date(getPostAnchorIso(a)).getTime() -
        new Date(getPostAnchorIso(b)).getTime()
    );

    const groups: { key: string; label: string; items: PublicPost[] }[] = [];
    const indexMap = new Map<string, number>();

    for (const post of sorted) {
      const isUndatedDraft = post.status === "DRAFT" && !post.scheduledAt;
      const key = isUndatedDraft
        ? "UNDATED_DRAFTS"
        : toLocalDateKey(new Date(getPostAnchorIso(post)));

      const idx = indexMap.get(key);
      if (idx === undefined) {
        indexMap.set(key, groups.length);
        groups.push({
          key,
          label: isUndatedDraft
            ? "Borradores sin fecha"
            : formatQueueDayHeading(key),
          items: [post],
        });
      } else {
        groups[idx].items.push(post);
      }
    }
    return groups;
  }, [filteredPosts]);

  const monthCells = useMemo(
    () => getMonthGridDays(cursorMonth.getFullYear(), cursorMonth.getMonth()),
    [cursorMonth]
  );

  const selectedDayPosts = postsByDay.get(selectedDayKey) ?? [];
  const monthLabel = cursorMonth.toLocaleDateString("es-ES", {
    month: "long",
    year: "numeric",
  });

  function goPrevMonth() {
    setCursorMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
    );
  }

  function goNextMonth() {
    setCursorMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
    );
  }

  function goToday() {
    setCursorMonth(new Date(todayDate.getFullYear(), todayDate.getMonth(), 1));
    setSelectedDayKey(todayKey);
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
            Calendario y Cola
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Planifica tus publicaciones, revisa estados y publica al instante.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* View Mode Switcher */}
          <div className="grid grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-900/80 p-1">
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                viewMode === "calendar"
                  ? "bg-zinc-800 text-zinc-100 shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              <span>Calendario</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("queue")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                viewMode === "queue"
                  ? "bg-zinc-800 text-zinc-100 shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <ListOrdered className="h-3.5 w-3.5" />
              <span>Cola</span>
            </button>
          </div>

          <Link
            href="/compose"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Programar Post</span>
            <span className="sm:hidden">Nuevo</span>
          </Link>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((filter) => {
            const active = statusFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setStatusFilter(filter.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-indigo-600 text-white"
                    : "bg-zinc-950/80 text-zinc-400 ring-1 ring-zinc-800 hover:text-zinc-200"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        <select
          aria-label="Filtrar por cuenta social"
          value={accountFilter}
          onChange={(e) => setAccountFilter(e.target.value)}
          className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 outline-none focus:border-indigo-500/60"
        >
          <option value="ALL">Todas las cuentas</option>
          {accounts.map((acc) => (
            <option key={acc.id} value={acc.id}>
              @{acc.handle} ({PLATFORM_CONFIG[acc.platform].label})
            </option>
          ))}
        </select>
      </div>

      {/* VIEW: CALENDAR */}
      {viewMode === "calendar" && (
        <div className="space-y-4">
          {/* Month Navigation */}
          <div className="flex items-center justify-between rounded-2xl border border-zinc-800/80 bg-zinc-900/50 px-4 py-3">
            <h2 className="text-sm font-semibold capitalize text-zinc-100 sm:text-base">
              {monthLabel}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Mes anterior"
                className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-300 transition hover:bg-zinc-800"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goToday}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Mes siguiente"
                className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-300 transition hover:bg-zinc-800"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* DESKTOP MONTHLY GRID */}
          <div className="hidden overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/40 md:block">
            <div className="grid grid-cols-7 border-b border-zinc-800/80 bg-zinc-900/80 text-center text-xs font-medium text-zinc-400">
              {WEEKDAYS_MON_FIRST.map((day) => (
                <div key={day} className="py-2.5">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-zinc-800/60">
              {monthCells.map((cell) => {
                const dayPosts = postsByDay.get(cell.key) ?? [];
                const isToday = cell.key === todayKey;

                return (
                  <div
                    key={cell.key}
                    className={`group flex min-h-32 flex-col gap-1.5 p-2 transition ${
                      cell.inCurrentMonth ? "bg-zinc-950/30" : "bg-zinc-950/80 opacity-45"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                          isToday
                            ? "bg-indigo-600 text-white"
                            : "text-zinc-400"
                        }`}
                      >
                        {cell.date.getDate()}
                      </span>

                      <Link
                        href={`/compose?date=${cell.key}`}
                        title={`Programar el ${cell.key}`}
                        aria-label={`Programar el ${cell.key}`}
                        className="rounded-md p-1 text-zinc-500 opacity-0 transition group-hover:opacity-100 hover:bg-zinc-800 hover:text-zinc-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </Link>
                    </div>

                    <div className="space-y-1">
                      {dayPosts.map((post) => {
                        const meta = POST_STATUS_META[post.status] ?? POST_STATUS_META.DRAFT;
                        return (
                          <button
                            key={post.id}
                            type="button"
                            onClick={() => setActivePost(post)}
                            className="w-full rounded-lg border border-zinc-800/80 bg-zinc-900/90 p-1.5 text-left transition hover:border-indigo-500/50 hover:bg-zinc-800/90"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="flex items-center gap-1 text-[10px] font-medium text-zinc-400">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                                />
                                {post.scheduledAt
                                  ? formatTimeShort(post.scheduledAt)
                                  : "Borr."}
                              </span>

                              <div className="flex items-center gap-1">
                                {post.targets.slice(0, 3).map((t) => (
                                  <span
                                    key={t.id}
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      PLATFORM_CONFIG[t.socialAccount.platform]
                                        .dotClass
                                    }`}
                                    title={t.socialAccount.platform}
                                  />
                                ))}
                              </div>
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-zinc-200">
                              {post.content || "[Multimedia]"}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* MOBILE COMPACT CALENDAR + DAY LIST */}
          <div className="space-y-4 md:hidden">
            <div className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3">
              <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-medium text-zinc-500">
                {WEEKDAYS_MON_FIRST.map((day) => (
                  <div key={day} className="py-1">
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {monthCells.map((cell) => {
                  const dayPosts = postsByDay.get(cell.key) ?? [];
                  const isToday = cell.key === todayKey;
                  const isSelected = cell.key === selectedDayKey;

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => setSelectedDayKey(cell.key)}
                      className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl py-1 text-xs transition ${
                        isSelected
                          ? "bg-indigo-600 text-white"
                          : isToday
                            ? "border border-indigo-500/50 bg-indigo-500/10 text-indigo-300"
                            : cell.inCurrentMonth
                              ? "text-zinc-200 hover:bg-zinc-800"
                              : "text-zinc-600"
                      }`}
                    >
                      <span className="font-medium">{cell.date.getDate()}</span>
                      <div className="flex h-1.5 items-center gap-0.5">
                        {dayPosts.slice(0, 3).map((p) => {
                          const meta =
                            POST_STATUS_META[p.status] ?? POST_STATUS_META.DRAFT;
                          return (
                            <span
                              key={p.id}
                              className={`h-1.5 w-1.5 rounded-full ${
                                isSelected ? "bg-white" : meta.dotClass
                              }`}
                            />
                          );
                        })}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected day details */}
            <div className="space-y-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold capitalize text-zinc-200">
                  {formatQueueDayHeading(selectedDayKey)}
                </h3>
                <Link
                  href={`/compose?date=${selectedDayKey}`}
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600/90 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-indigo-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Programar este día</span>
                </Link>
              </div>

              {selectedDayPosts.length === 0 ? (
                <p className="py-4 text-center text-xs text-zinc-500">
                  No hay publicaciones para este día.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedDayPosts.map((post) => {
                    const meta =
                      POST_STATUS_META[post.status] ?? POST_STATUS_META.DRAFT;
                    return (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => setActivePost(post)}
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 p-3 text-left transition hover:border-indigo-500/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            {post.scheduledAt
                              ? formatTimeShort(post.scheduledAt)
                              : "Sin hora"}
                          </span>
                        </div>
                        <p className="mt-2 line-clamp-2 text-xs text-zinc-200">
                          {post.content || "[Multimedia]"}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW: QUEUE */}
      {viewMode === "queue" && (
        <div className="space-y-4">
          {queueGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-14 text-center">
              <CalendarIcon className="h-8 w-8 text-zinc-600" />
              <p className="mt-3 text-sm font-medium text-zinc-200">
                No hay publicaciones con estos filtros
              </p>
              <Link
                href="/compose"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
              >
                <Plus className="h-4 w-4" />
                Crear publicación
              </Link>
            </div>
          ) : (
            queueGroups.map((group) => (
              <section
                key={group.key}
                className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/50"
              >
                <div className="border-b border-zinc-800/70 bg-zinc-900/80 px-4 py-2.5 text-xs font-semibold capitalize text-zinc-300">
                  {group.label}
                </div>
                <div className="divide-y divide-zinc-800/60">
                  {group.items.map((post) => {
                    const meta =
                      POST_STATUS_META[post.status] ?? POST_STATUS_META.DRAFT;
                    return (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => setActivePost(post)}
                        className="flex w-full flex-col gap-2.5 p-4 text-left transition hover:bg-zinc-900/80 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                              />
                              {meta.label}
                            </span>

                            {post.scheduledAt && (
                              <span className="font-mono text-xs text-zinc-400">
                                {formatTimeShort(post.scheduledAt)}
                              </span>
                            )}

                            {post.mediaUrls.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
                                <ImageIcon className="h-3 w-3" />
                                {post.mediaUrls.length}
                              </span>
                            )}
                          </div>

                          <p className="line-clamp-2 text-sm text-zinc-100">
                            {post.content || (
                              <span className="italic text-zinc-500">
                                [Publicación multimedia]
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                          {post.targets.map((target) => (
                            <span
                              key={target.id}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium ${
                                PLATFORM_CONFIG[target.socialAccount.platform]
                                  .badgeClass
                              }`}
                            >
                              <PlatformIcon
                                platform={target.socialAccount.platform}
                                className="h-3 w-3"
                              />
                              <span>@{target.socialAccount.handle}</span>
                            </span>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      {/* Detail Modal */}
      {activePost && (
        <PostDetailModal
          post={activePost}
          onClose={() => setActivePost(null)}
          onPublished={(updated) => {
            setPosts((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
            setActivePost(updated);
            pushToast(
              updated.status === "PUBLISHED" ? "success" : "error",
              updated.status === "PUBLISHED"
                ? "Publicación enviada correctamente."
                : updated.errorMessage || "Algunas cuentas fallaron al publicar."
            );
          }}
          onDuplicated={(duplicated) => {
            setPosts((prev) => [duplicated, ...prev]);
            setActivePost(duplicated);
            pushToast("success", "Post duplicado como borrador.");
          }}
          onDeleted={(deletedId) => {
            setPosts((prev) => prev.filter((item) => item.id !== deletedId));
            setActivePost(null);
            pushToast("success", "Publicación eliminada.");
          }}
          onError={(msg) => pushToast("error", msg)}
        />
      )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
