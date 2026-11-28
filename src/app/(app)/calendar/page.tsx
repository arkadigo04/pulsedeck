import { prisma } from "@/lib/prisma";
import { sanitizeAccount, serializePost } from "@/lib/serializers";
import { CalendarView } from "@/components/CalendarView";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const [posts, accounts] = await Promise.all([
    prisma.post.findMany({
      orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }],
      include: {
        targets: {
          include: { socialAccount: true },
        },
      },
    }),
    prisma.socialAccount.findMany({
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <CalendarView
      initialPosts={posts.map(serializePost)}
      accounts={accounts.map(sanitizeAccount)}
    />
  );
}
