import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isAuthDisabled } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  if (isAuthDisabled()) {
    redirect("/");
  }

  return (
    <main className="safe-top safe-bottom relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-zinc-950 px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 left-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-600/10 blur-3xl"
      />
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
