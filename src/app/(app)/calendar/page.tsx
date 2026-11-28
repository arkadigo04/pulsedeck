import Link from "next/link";
import { Calendar as CalendarIcon, Plus } from "lucide-react";

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export default function CalendarPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
            Calendario
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Vista visual de tus publicaciones programadas y publicadas.
          </p>
        </div>

        <Link
          href="/compose"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Programar Post
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/50">
        <div className="flex items-center justify-between border-b border-zinc-800/70 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-medium text-zinc-200">
            <CalendarIcon className="h-4 w-4 text-indigo-400" />
            <span>Vista semanal · Próximamente</span>
          </div>
          <span className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-400">
            Sprint 2
          </span>
        </div>

        <div className="grid grid-cols-7 border-b border-zinc-800/70 bg-zinc-900/80 text-center text-xs font-medium text-zinc-400">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2.5">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-zinc-800/60">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="flex min-h-36 flex-col justify-between p-2.5 text-xs text-zinc-600"
            >
              <span>—</span>
              <span className="hidden text-[11px] text-zinc-700 sm:inline">
                Sin eventos
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
