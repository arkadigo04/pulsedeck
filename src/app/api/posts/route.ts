import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializePost } from "@/lib/serializers";
import { POST_STATUSES, type PostStatus } from "@/lib/types";

function isValidStatus(value: unknown): value is PostStatus {
  return typeof value === "string" && (POST_STATUSES as readonly string[]).includes(value);
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const statusParam = searchParams.get("status");
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");

  const where: {
    status?: string;
    scheduledAt?: { gte?: Date; lte?: Date };
  } = {};

  if (statusParam) {
    if (!isValidStatus(statusParam)) {
      return NextResponse.json({ error: "Estado no válido." }, { status: 400 });
    }
    where.status = statusParam;
  }

  if (fromParam || toParam) {
    const range: { gte?: Date; lte?: Date } = {};
    if (fromParam) {
      const d = new Date(fromParam);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Parámetro 'from' inválido." }, { status: 400 });
      }
      range.gte = d;
    }
    if (toParam) {
      const d = new Date(toParam);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Parámetro 'to' inválido." }, { status: 400 });
      }
      range.lte = d;
    }
    where.scheduledAt = range;
  }

  const posts = await prisma.post.findMany({
    where,
    orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }],
    include: {
      targets: {
        include: { socialAccount: true },
      },
    },
  });

  return NextResponse.json({
    posts: posts.map(serializePost),
  });
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const content = typeof body.content === "string" ? body.content.trim() : "";
  const rawMediaUrls = Array.isArray(body.mediaUrls) ? body.mediaUrls : [];
  const mediaUrls = rawMediaUrls.filter(
    (u): u is string => typeof u === "string" && u.trim().length > 0
  );

  if (!content && mediaUrls.length === 0) {
    return NextResponse.json(
      { error: "El post debe incluir texto o al menos un archivo multimedia." },
      { status: 400 }
    );
  }

  const status = body.status === "SCHEDULED" ? "SCHEDULED" : "DRAFT";
  if (body.status !== undefined && body.status !== "DRAFT" && body.status !== "SCHEDULED") {
    return NextResponse.json(
      { error: "Solo se permite crear posts en estado DRAFT o SCHEDULED." },
      { status: 400 }
    );
  }

  let scheduledAt: Date | null = null;
  if (body.scheduledAt) {
    if (typeof body.scheduledAt !== "string") {
      return NextResponse.json({ error: "Fecha programada inválida." }, { status: 400 });
    }
    const parsed = new Date(body.scheduledAt);
    if (Number.isNaN(parsed.getTime())) {
      return NextResponse.json({ error: "Fecha programada inválida." }, { status: 400 });
    }
    scheduledAt = parsed;
  }

  if (status === "SCHEDULED" && !scheduledAt) {
    return NextResponse.json(
      { error: "Debes indicar una fecha y hora para programar el post." },
      { status: 400 }
    );
  }

  const rawAccountIds = Array.isArray(body.accountIds) ? body.accountIds : [];
  const accountIds = [
    ...new Set(
      rawAccountIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
    ),
  ];

  if (status === "SCHEDULED" && accountIds.length === 0) {
    return NextResponse.json(
      { error: "Selecciona al menos una cuenta destino para programar." },
      { status: 400 }
    );
  }

  if (accountIds.length > 0) {
    const foundCount = await prisma.socialAccount.count({
      where: { id: { in: accountIds } },
    });
    if (foundCount !== accountIds.length) {
      return NextResponse.json(
        { error: "Alguna de las cuentas seleccionadas no existe." },
        { status: 400 }
      );
    }
  }

  const created = await prisma.$transaction(async (tx) => {
    const post = await tx.post.create({
      data: {
        content,
        mediaUrls: JSON.stringify(mediaUrls),
        status,
        scheduledAt,
        targets: {
          create: accountIds.map((socialAccountId) => ({
            socialAccountId,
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
    return post;
  });

  return NextResponse.json({ post: serializePost(created) }, { status: 201 });
}
