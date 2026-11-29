import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { sanitizeAccount, serializePost } from "@/lib/serializers";
import { PostComposer } from "@/components/PostComposer";

export const dynamic = "force-dynamic";

export default async function ComposePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; date?: string }>;
}) {
  const { id, date } = await searchParams;
  const validDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;

  const [activeAccounts, existingPost] = await Promise.all([
    prisma.socialAccount.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
    }),
    id
      ? prisma.post.findUnique({
          where: { id },
          include: {
            targets: {
              include: { socialAccount: true },
            },
          },
        })
      : Promise.resolve(null),
  ]);

  if (id && !existingPost) {
    return (
      <div className="surface-card mx-auto max-w-md p-8 text-center">
        <h1 className="font-display text-[20px] text-ink">
          Publicación no encontrada
        </h1>
        <p className="mt-1.5 text-[14px] text-slate">
          El borrador o post que intentas editar no existe o fue eliminado.
        </p>
        <Link
          href="/compose"
          className="btn-ink mt-6 inline-flex min-h-[44px] items-center rounded-full px-5 text-xs font-medium"
        >
          Crear nuevo post
        </Link>
      </div>
    );
  }

  return (
    <PostComposer
      accounts={activeAccounts.map(sanitizeAccount)}
      initialPost={existingPost ? serializePost(existingPost) : null}
      initialDate={validDate}
    />
  );
}
