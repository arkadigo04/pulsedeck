"use client";

import { useState, FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Activity, ArrowRight, Eye, EyeOff, Loader2, Lock } from "lucide-react";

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
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-ink text-white shadow-sm">
          <Activity className="h-5 w-5" strokeWidth={2.2} />
        </div>
        <h1 className="font-display text-[24px] leading-[1.2] text-ink">
          PulseDeck
        </h1>
        <p className="mt-1.5 text-[14px] text-slate">
          Introduce tu contraseña de acceso para continuar
        </p>
      </div>

      <form onSubmit={handleSubmit} className="surface-card p-6 sm:p-7">
        <label
          htmlFor="password"
          className="mb-2 block text-[12px] font-medium text-graphite"
        >
          Contraseña
        </label>

        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone" />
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
            className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white py-2.5 pr-12 pl-10 text-base text-graphite placeholder-stone outline-none focus:border-ink focus:ring-2 focus:ring-ink/10 sm:text-[14px]"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            className="kowalski-transition absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-slate hover:text-ink active:scale-[0.95]"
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
            className="mt-3 rounded-lg border border-[#ea4335]/30 bg-[#fef2f2] px-3 py-2 text-[12px] text-[#c5221f]"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading || password.length === 0}
          className="btn-ink mt-5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-6 text-[14px] font-medium disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Verificando...</span>
            </>
          ) : (
            <>
              <span>Entrar</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-[12px] text-stone">
        Instancia self-hosted · Sesión segura HTTP-only
      </p>
    </div>
  );
}
