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
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 text-center">
        <h1 className="text-lg font-semibold text-zinc-100">
          Publicación no encontrada
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          El borrador o post que intentas editar no existe o fue eliminado.
        </p>
        <Link
          href="/compose"
          className="mt-5 inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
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
