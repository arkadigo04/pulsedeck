import { AppShell } from "@/components/AppShell";
import { isAuthDisabled } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShell authDisabled={isAuthDisabled()}>{children}</AppShell>;
}
