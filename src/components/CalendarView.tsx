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
import { toast } from "sonner";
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
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[24px] leading-[1.2] text-ink sm:text-[28px]">
            Calendario y Cola
          </h1>
          <p className="mt-1 text-[14px] text-slate">
            Planifica tus publicaciones, revisa estados y publica al instante.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Mode Pill Switcher */}
          <div className="inline-grid grid-cols-2 rounded-full border border-silver bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`kowalski-transition inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-medium active:scale-[0.97] sm:min-h-[32px] ${
                viewMode === "calendar"
                  ? "bg-ink text-white"
                  : "text-slate hover:text-ink"
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              <span>Calendario</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("queue")}
              className={`kowalski-transition inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-medium active:scale-[0.97] sm:min-h-[32px] ${
                viewMode === "queue"
                  ? "bg-ink text-white"
                  : "text-slate hover:text-ink"
              }`}
            >
              <ListOrdered className="h-3.5 w-3.5" />
              <span>Cola</span>
            </button>
          </div>

          <Link
            href="/compose"
            className="btn-ink inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-medium sm:min-h-[40px]"
          >
            <Plus className="h-4 w-4" />
            <span>Programar Post</span>
          </Link>
        </div>
      </header>

      {/* Filters Bar */}
      <div className="surface-card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((filter) => {
            const active = statusFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setStatusFilter(filter.id)}
                className={`kowalski-transition min-h-[36px] rounded-full px-3 py-1 text-xs font-medium active:scale-[0.97] sm:min-h-[30px] ${
                  active
                    ? "bg-ink text-white"
                    : "border border-silver bg-paper/70 text-graphite hover:bg-paper"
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
          className="kowalski-transition min-h-[44px] rounded-lg border border-silver bg-white px-3 text-base text-graphite outline-none focus:border-ink sm:min-h-[36px] sm:text-[14px]"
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
          <div className="surface-card flex items-center justify-between px-4 py-3 sm:px-5">
            <h2 className="font-display text-[18px] capitalize text-ink sm:text-[20px]">
              {monthLabel}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Mes anterior"
                className="btn-ghost flex h-10 w-10 items-center justify-center rounded-full sm:h-8 sm:w-8"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goToday}
                className="btn-ghost min-h-[40px] rounded-full px-3.5 text-xs font-medium sm:min-h-[32px]"
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Mes siguiente"
                className="btn-ghost flex h-10 w-10 items-center justify-center rounded-full sm:h-8 sm:w-8"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* DESKTOP MONTHLY GRID */}
          <div className="surface-card hidden overflow-hidden md:block">
            <div className="grid grid-cols-7 border-b border-silver bg-paper/70 text-center text-[12px] font-medium text-slate">
              {WEEKDAYS_MON_FIRST.map((day) => (
                <div key={day} className="py-2.5">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-silver/80">
              {monthCells.map((cell) => {
                const dayPosts = postsByDay.get(cell.key) ?? [];
                const isToday = cell.key === todayKey;

                return (
                  <div
                    key={cell.key}
                    className={`group flex min-h-32 flex-col gap-1.5 p-2 transition-colors ${
                      cell.inCurrentMonth ? "bg-white" : "bg-paper/65 text-stone"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                          isToday
                            ? "bg-ink text-white"
                            : cell.inCurrentMonth
                              ? "text-graphite"
                              : "text-stone"
                        }`}
                      >
                        {cell.date.getDate()}
                      </span>

                      <Link
                        href={`/compose?date=${cell.key}`}
                        title={`Programar el ${cell.key}`}
                        aria-label={`Programar el ${cell.key}`}
                        className="kowalski-transition rounded-full p-1 text-slate opacity-0 group-hover:opacity-100 hover:bg-paper hover:text-ink active:scale-[0.92]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </Link>
                    </div>

                    <div className="space-y-1">
                      {dayPosts.map((post) => {
                        const meta =
                          POST_STATUS_META[post.status] ?? POST_STATUS_META.DRAFT;
                        return (
                          <button
                            key={post.id}
                            type="button"
                            onClick={() => setActivePost(post)}
                            className="kowalski-transition w-full rounded-lg border border-silver/90 bg-paper/55 p-1.5 text-left hover:border-stone/50 hover:bg-paper active:scale-[0.98]"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="tabular-nums flex items-center gap-1 text-[10px] font-medium text-slate">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                                />
                                {post.scheduledAt
                                  ? formatTimeShort(post.scheduledAt)
                                  : "Borr."}
                              </span>

                              <div className="flex items-center gap-1 text-graphite">
                                {post.targets.slice(0, 3).map((t) => (
                                  <PlatformIcon
                                    key={t.id}
                                    platform={t.socialAccount.platform}
                                    className="h-2.5 w-2.5"
                                  />
                                ))}
                              </div>
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-graphite">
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
            <div className="surface-card overflow-hidden p-3">
              <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-medium text-slate">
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
                      className={`kowalski-transition flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg py-1 text-xs active:scale-[0.95] ${
                        isSelected
                          ? "bg-ink text-white"
                          : isToday
                            ? "border border-action-blue/50 bg-info-banner text-[#007acc]"
                            : cell.inCurrentMonth
                              ? "text-graphite hover:bg-paper"
                              : "text-stone"
                      }`}
                    >
                      <span className="tabular-nums font-medium">
                        {cell.date.getDate()}
                      </span>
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
            <div className="surface-card space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13px] font-medium capitalize text-ink">
                  {formatQueueDayHeading(selectedDayKey)}
                </h3>
                <Link
                  href={`/compose?date=${selectedDayKey}`}
                  className="btn-ink inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Programar este día</span>
                </Link>
              </div>

              {selectedDayPosts.length === 0 ? (
                <p className="py-5 text-center text-xs text-slate">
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
                        className="kowalski-transition w-full rounded-xl border border-silver bg-paper/55 p-3.5 text-left hover:bg-paper active:scale-[0.98]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                            />
                            {meta.label}
                          </span>
                          <span className="tabular-nums text-[12px] text-slate">
                            {post.scheduledAt
                              ? formatTimeShort(post.scheduledAt)
                              : "Sin hora"}
                          </span>
                        </div>
                        <p className="mt-2 line-clamp-2 text-[13px] text-graphite">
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
            <div className="surface-card flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-paper text-slate">
                <CalendarIcon className="h-4 w-4" />
              </div>
              <p className="mt-3 text-[14px] font-medium text-graphite">
                No hay publicaciones con estos filtros
              </p>
              <Link
                href="/compose"
                className="btn-ink mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-5 text-xs font-medium"
              >
                <Plus className="h-4 w-4" />
                <span>Crear publicación</span>
              </Link>
            </div>
          ) : (
            queueGroups.map((group) => (
              <section key={group.key} className="surface-card overflow-hidden">
                <div className="border-b border-silver bg-paper/70 px-4 py-2.5 text-xs font-medium capitalize text-slate sm:px-5">
                  {group.label}
                </div>
                <div className="divide-y divide-silver/70">
                  {group.items.map((post) => {
                    const meta =
                      POST_STATUS_META[post.status] ?? POST_STATUS_META.DRAFT;
                    return (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => setActivePost(post)}
                        className="kowalski-transition flex w-full flex-col gap-2.5 p-4 text-left hover:bg-paper/50 active:scale-[0.99] sm:flex-row sm:items-center sm:justify-between sm:px-5"
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                              />
                              {meta.label}
                            </span>

                            {post.scheduledAt && (
                              <span className="tabular-nums text-xs font-medium text-slate">
                                {formatTimeShort(post.scheduledAt)}
                              </span>
                            )}

                            {post.mediaUrls.length > 0 && (
                              <span className="tabular-nums inline-flex items-center gap-1 text-[11px] text-stone">
                                <ImageIcon className="h-3 w-3" />
                                {post.mediaUrls.length}
                              </span>
                            )}
                          </div>

                          <p className="line-clamp-2 text-[14px] text-graphite">
                            {post.content || (
                              <span className="italic text-stone">
                                [Publicación multimedia]
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                          {post.targets.map((target) => (
                            <span
                              key={target.id}
                              className="inline-flex items-center gap-1 rounded-full border border-silver bg-paper px-2.5 py-0.5 text-[11px] font-medium text-graphite"
                            >
                              <PlatformIcon
                                platform={target.socialAccount.platform}
                                className="h-3 w-3 text-ink"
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

      {/* Detail Modal / Vaul Drawer */}
      {activePost && (
        <PostDetailModal
          post={activePost}
          onClose={() => setActivePost(null)}
          onPublished={(updated) => {
            setPosts((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
            setActivePost(updated);
            if (updated.status === "PUBLISHED") {
              toast.success("Publicación enviada correctamente.");
            } else {
              toast.error(
                updated.errorMessage || "Algunas cuentas fallaron al publicar."
              );
            }
          }}
          onDuplicated={(duplicated) => {
            setPosts((prev) => [duplicated, ...prev]);
            setActivePost(duplicated);
            toast.success("Post duplicado como borrador.");
          }}
          onDeleted={(deletedId) => {
            setPosts((prev) => prev.filter((item) => item.id !== deletedId));
            setActivePost(null);
            toast.success("Publicación eliminada.");
          }}
          onError={(msg) => toast.error(msg)}
        />
      )}
    </div>
  );
}
