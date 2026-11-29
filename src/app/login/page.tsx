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
    <main className="safe-top safe-bottom flex min-h-dvh flex-col items-center justify-center bg-paper px-4 py-12">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
