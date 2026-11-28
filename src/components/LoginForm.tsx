"use client";

import { useState, FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Activity, Eye, EyeOff, Lock, ArrowRight, Loader2 } from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = (await response.json()) as { ok?: boolean; error?: string };

      if (!response.ok || !data.ok) {
        setError(data.error ?? "No se pudo iniciar sesión.");
        setIsLoading(false);
        return;
      }

      const from = searchParams.get("from");
      const safeRedirect =
        from && from.startsWith("/") && !from.startsWith("//") ? from : "/";
      router.replace(safeRedirect);
      router.refresh();
    } catch {
      setError("Error de conexión con el servidor.");
      setIsLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm">
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-500/10 shadow-lg shadow-indigo-500/10">
          <Activity className="h-6 w-6 text-indigo-400" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
          PulseDeck
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          Introduce tu contraseña de acceso para continuar
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-6 shadow-2xl shadow-black/50 backdrop-blur-xl"
      >
        <label
          htmlFor="password"
          className="mb-2 block text-xs font-medium uppercase tracking-wider text-zinc-400"
        >
          Contraseña
        </label>

        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
            autoComplete="current-password"
            autoFocus
            required
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950/90 py-2.5 pr-10 pl-10 text-sm text-zinc-100 placeholder-zinc-600 transition outline-none focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/20"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            className="absolute top-1/2 right-3 -translate-y-1/2 text-zinc-500 transition hover:text-zinc-300"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-300"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || password.length === 0}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Verificando...
            </>
          ) : (
            <>
              Entrar
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-zinc-600">
        Instancia self-hosted · Sesión segura HTTP-only
      </p>
    </div>
  );
}
