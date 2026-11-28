import { NextRequest, NextResponse } from "next/server";
import { publishPost } from "@/lib/publisher";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const post = await publishPost(id);

  if (!post) {
    return NextResponse.json({ error: "Post no encontrado." }, { status: 404 });
  }

  return NextResponse.json({ post });
}
