import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializePost } from "@/lib/serializers";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const post = await prisma.post.findUnique({
    where: { id },
    include: {
      targets: {
        include: { socialAccount: true },
      },
    },
  });

  if (!post) {
    return NextResponse.json({ error: "Post no encontrado." }, { status: 404 });
  }

  return NextResponse.json({ post: serializePost(post) });
}

export async function PATCH(
  request: NextRequest,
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

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const content =
    body.content !== undefined
      ? typeof body.content === "string"
        ? body.content.trim()
        : ""
      : existing.content;

  let mediaUrlsJson = existing.mediaUrls;
  let mediaListLength = 0;
  if (body.mediaUrls !== undefined) {
    const rawMedia = Array.isArray(body.mediaUrls) ? body.mediaUrls : [];
    const cleaned = rawMedia.filter(
      (u): u is string => typeof u === "string" && u.trim().length > 0
    );
    mediaListLength = cleaned.length;
    mediaUrlsJson = JSON.stringify(cleaned);
  } else {
    try {
      const parsed = JSON.parse(existing.mediaUrls) as unknown[];
      mediaListLength = Array.isArray(parsed) ? parsed.length : 0;
    } catch {
      mediaListLength = 0;
    }
  }

  if (!content && mediaListLength === 0) {
    return NextResponse.json(
      { error: "El post debe incluir texto o al menos un archivo multimedia." },
      { status: 400 }
    );
  }

  let status = existing.status;
  if (body.status !== undefined) {
    if (body.status !== "DRAFT" && body.status !== "SCHEDULED") {
      return NextResponse.json(
        { error: "Estado permitido para edición: DRAFT o SCHEDULED." },
        { status: 400 }
      );
    }
    status = body.status;
  }

  let scheduledAt: Date | null = existing.scheduledAt;
  if (body.scheduledAt !== undefined) {
    if (body.scheduledAt === null || body.scheduledAt === "") {
      scheduledAt = null;
    } else if (typeof body.scheduledAt === "string") {
      const parsed = new Date(body.scheduledAt);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json({ error: "Fecha programada inválida." }, { status: 400 });
      }
      scheduledAt = parsed;
    } else {
      return NextResponse.json({ error: "Fecha programada inválida." }, { status: 400 });
    }
  }

  if (status === "SCHEDULED" && !scheduledAt) {
    return NextResponse.json(
      { error: "Debes indicar una fecha y hora para programar el post." },
      { status: 400 }
    );
  }

  let nextAccountIds: string[] | undefined;
  if (body.accountIds !== undefined) {
    if (!Array.isArray(body.accountIds)) {
      return NextResponse.json({ error: "accountIds debe ser una lista." }, { status: 400 });
    }
    nextAccountIds = [
      ...new Set(
        body.accountIds.filter(
          (aid): aid is string => typeof aid === "string" && aid.trim().length > 0
        )
      ),
    ];

    if (nextAccountIds.length > 0) {
      const foundCount = await prisma.socialAccount.count({
        where: { id: { in: nextAccountIds } },
      });
      if (foundCount !== nextAccountIds.length) {
        return NextResponse.json(
          { error: "Alguna de las cuentas seleccionadas no existe." },
          { status: 400 }
        );
      }
    }
  }

  const effectiveTargetsCount =
    nextAccountIds !== undefined ? nextAccountIds.length : existing.targets.length;
  if (status === "SCHEDULED" && effectiveTargetsCount === 0) {
    return NextResponse.json(
      { error: "Selecciona al menos una cuenta destino para programar." },
      { status: 400 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (nextAccountIds !== undefined) {
      await tx.postTarget.deleteMany({ where: { postId: id } });
      if (nextAccountIds.length > 0) {
        await tx.postTarget.createMany({
          data: nextAccountIds.map((socialAccountId) => ({
            postId: id,
            socialAccountId,
            platformStatus: "PENDING",
          })),
        });
      }
    }

    return tx.post.update({
      where: { id },
      data: {
        content,
        mediaUrls: mediaUrlsJson,
        status,
        scheduledAt,
      },
      include: {
        targets: {
          include: { socialAccount: true },
        },
      },
    });
  });

  return NextResponse.json({ post: serializePost(updated) });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const existing = await prisma.post.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Post no encontrado." }, { status: 404 });
  }

  await prisma.post.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
