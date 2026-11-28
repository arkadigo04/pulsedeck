import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializePost } from "@/lib/serializers";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const existing = await prisma.post.findUnique({
    where: { id },
    include: { targets: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Post no encontrado." }, { status: 404 });
  }

  const duplicated = await prisma.$transaction(async (tx) => {
    return tx.post.create({
      data: {
        content: existing.content,
        mediaUrls: existing.mediaUrls,
        status: "DRAFT",
        scheduledAt: null,
        publishedAt: null,
        errorMessage: null,
        targets: {
          create: existing.targets.map((target) => ({
            socialAccountId: target.socialAccountId,
            platformStatus: "PENDING",
          })),
        },
      },
      include: {
        targets: {
          include: { socialAccount: true },
        },
      },
    });
  });

  return NextResponse.json({ post: serializePost(duplicated) }, { status: 201 });
}
