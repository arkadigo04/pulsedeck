"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  Calendar,
  LayoutGrid,
  LogOut,
  PenLine,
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
  icon: typeof LayoutGrid;
  featured?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Dashboard", shortLabel: "Inicio", icon: LayoutGrid },
  { href: "/calendar", label: "Calendario", shortLabel: "Agenda", icon: Calendar },
  { href: "/compose", label: "Crear Post", shortLabel: "Crear", icon: PenLine, featured: true },
  { href: "/accounts", label: "Cuentas", shortLabel: "Cuentas", icon: Share2 },
];

export function AppShell({ children, authDisabled }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
        return;
      }
      if (event.key !== "c" && event.key !== "C") {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable
        ) {
          return;
        }
      }

      event.preventDefault();
      router.push("/compose");
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [router]);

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
    <div className="min-h-dvh bg-paper text-graphite">
      {/* Desktop Fixed Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-silver bg-white md:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-silver/70 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-white">
            <Activity className="h-4 w-4" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <p className="font-display text-[17px] leading-none text-ink">
              PulseDeck
            </p>
            <p className="mt-1 text-[11px] leading-none text-slate">
              Self-hosted · v1
            </p>
          </div>
        </div>

        <div className="px-4 pt-4 pb-2">
          <Link
            href="/compose"
            className="btn-ink flex w-full items-center justify-between rounded-full px-4 py-2.5 text-[13px] font-medium"
          >
            <span className="inline-flex items-center gap-2">
              <Plus className="h-4 w-4" />
              <span>Crear Post</span>
            </span>
            <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white/90">
              C
            </kbd>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`kowalski-transition group flex items-center gap-2.5 rounded-lg px-3 py-2 text-[14px] active:scale-[0.97] ${
                  active
                    ? "bg-paper font-medium text-ink"
                    : "font-normal text-slate hover:bg-paper/70 hover:text-graphite"
                }`}
              >
                <Icon
                  className={`h-4 w-4 kowalski-transition ${
                    active ? "text-ink" : "text-stone group-hover:text-graphite"
                  }`}
                  strokeWidth={active ? 2 : 1.75}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-silver/70 p-3">
          <div className="flex items-center justify-between rounded-lg bg-paper px-3 py-2">
            <div className="flex items-center gap-2 text-xs text-slate">
              <ShieldCheck className="h-3.5 w-3.5 text-graphite" />
              <span>{authDisabled ? "Auth externa" : "Sesión activa"}</span>
            </div>
            {!authDisabled && (
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="kowalski-transition rounded-md p-1.5 text-slate hover:bg-white hover:text-ink active:scale-[0.97] disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Top Header (with iPhone notch safe-area) */}
      <header className="safe-top sticky top-0 z-30 border-b border-silver bg-white/92 backdrop-blur-md md:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link
            href="/"
            className="kowalski-transition flex min-h-[44px] items-center gap-2.5 active:scale-[0.97]"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink text-white">
              <Activity className="h-3.5 w-3.5" strokeWidth={2.2} />
            </div>
            <span className="font-display text-[17px] leading-none text-ink">
              PulseDeck
            </span>
          </Link>

          {!authDisabled && (
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              aria-label="Cerrar sesión"
              className="btn-ghost flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-graphite"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Salir</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="md:pl-60">
        <div className="mx-auto max-w-[1200px] px-4 pt-6 pb-28 sm:px-6 md:px-8 md:py-10 md:pb-14">
          {children}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation (with iPhone home indicator safe-area) */}
      <nav
        aria-label="Navegación móvil"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-silver bg-white/95 backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-4 items-center gap-1.5 px-3 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            if (item.featured) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="btn-ink flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1.5 text-[11px] font-medium"
                >
                  <Icon className="h-4 w-4" strokeWidth={2} />
                  <span>{item.shortLabel}</span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`kowalski-transition flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[11px] active:scale-[0.97] ${
                  active
                    ? "bg-paper font-medium text-ink"
                    : "font-normal text-slate hover:text-graphite"
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={active ? 2 : 1.75} />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
