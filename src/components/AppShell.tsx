"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  Calendar,
  LayoutDashboard,
  LogOut,
  PenSquare,
  Plus,
  Share2,
  ShieldCheck,
} from "lucide-react";

interface AppShellProps {
  children: React.ReactNode;
  authDisabled: boolean;
}

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  featured?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Dashboard", shortLabel: "Inicio", icon: LayoutDashboard },
  { href: "/calendar", label: "Calendario", shortLabel: "Agenda", icon: Calendar },
  { href: "/compose", label: "Crear Post", shortLabel: "Crear", icon: PenSquare, featured: true },
  { href: "/accounts", label: "Cuentas y Webhooks", shortLabel: "Cuentas", icon: Share2 },
];

export function AppShell({ children, authDisabled }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="min-h-dvh bg-zinc-950 text-zinc-100">
      {/* Desktop Fixed Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-zinc-800/80 bg-zinc-950/95 md:flex">
        <div className="flex h-16 items-center gap-3 border-b border-zinc-800/70 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10">
            <Activity className="h-5 w-5 text-indigo-400" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight text-zinc-100">
              PulseDeck
            </p>
            <p className="text-[11px] text-zinc-500">Social Deck · Self-hosted</p>
          </div>
        </div>

        <div className="p-4">
          <Link
            href="/compose"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Crear Post
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-zinc-900 text-zinc-100 ring-1 ring-zinc-800"
                    : "text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-200"
                }`}
              >
                <Icon
                  className={`h-4 w-4 transition ${
                    active
                      ? "text-indigo-400"
                      : "text-zinc-500 group-hover:text-zinc-300"
                  }`}
                />
                <span>{item.label}</span>
                {item.featured && !active && (
                  <span className="ml-auto rounded-md bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-400">
                    Nuevo
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-zinc-800/70 p-3">
          <div className="flex items-center justify-between rounded-xl bg-zinc-900/60 px-3 py-2.5">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>{authDisabled ? "Auth externa" : "Sesión protegida"}</span>
            </div>
            {!authDisabled && (
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Top Header (with iPhone notch safe-area) */}
      <header className="safe-top sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-xl md:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/10">
              <Activity className="h-4 w-4 text-indigo-400" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-zinc-100">
              PulseDeck
            </span>
          </Link>

          {!authDisabled && (
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              aria-label="Cerrar sesión"
              className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:bg-zinc-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Salir</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="md:pl-64">
        <div className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 md:py-8 md:pb-12">
          {children}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation (with iPhone home indicator safe-area) */}
      <nav
        aria-label="Navegación móvil"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-zinc-800/90 bg-zinc-950/90 backdrop-blur-xl md:hidden"
      >
        <div className="grid grid-cols-4 items-center gap-1 px-2 py-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            if (item.featured) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? "bg-indigo-500 text-white shadow-lg shadow-indigo-500/30"
                      : "bg-indigo-600/90 text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-500"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.shortLabel}</span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition ${
                  active
                    ? "bg-zinc-900 text-indigo-400"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
