import { prisma } from "@/lib/prisma";
import { sanitizeAccount } from "@/lib/serializers";
import { AccountsManager } from "@/components/AccountsManager";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const accounts = await prisma.socialAccount.findMany({
    orderBy: { createdAt: "desc" },
  });

  return <AccountsManager initialAccounts={accounts.map(sanitizeAccount)} />;
}
