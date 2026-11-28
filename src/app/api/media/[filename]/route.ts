import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  isAuthDisabled,
  verifySessionToken,
} from "@/lib/auth";
import { resolveSafeMediaPath, verifyMediaSignature } from "@/lib/media";

function nodeStreamToWeb(nodeStream: ReturnType<typeof createReadStream>) {
  return Readable.toWeb(nodeStream) as unknown as ReadableStream<Uint8Array>;
}

async function isAuthorizedMediaRequest(
  request: NextRequest,
  filename: string
): Promise<boolean> {
  if (isAuthDisabled()) {
    return true;
  }

  const exp = request.nextUrl.searchParams.get("exp");
  const sig = request.nextUrl.searchParams.get("sig");
  if (exp && sig && verifyMediaSignature(filename, exp, sig)) {
    return true;
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;

  const authorized = await isAuthorizedMediaRequest(request, filename);
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const resolved = resolveSafeMediaPath(filename);
  if (!resolved) {
    return NextResponse.json({ error: "Archivo inválido" }, { status: 400 });
  }

  let fileStats;
  try {
    fileStats = await stat(resolved.filePath);
  } catch {
    return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });
  }

  if (!fileStats.isFile()) {
    return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });
  }

  const fileSize = fileStats.size;
  const rangeHeader = request.headers.get("range");

  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (!match) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${fileSize}` },
      });
    }

    const start = match[1] ? Number.parseInt(match[1], 10) : 0;
    const end = match[2]
      ? Math.min(Number.parseInt(match[2], 10), fileSize - 1)
      : fileSize - 1;

    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${fileSize}` },
      });
    }

    const chunkSize = end - start + 1;
    const stream = createReadStream(resolved.filePath, { start, end });

    return new NextResponse(nodeStreamToWeb(stream), {
      status: 206,
      headers: {
        "Content-Type": resolved.mimeType,
        "Content-Length": String(chunkSize),
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=3600",
      },
    });
  }

  const stream = createReadStream(resolved.filePath);
  return new NextResponse(nodeStreamToWeb(stream), {
    status: 200,
    headers: {
      "Content-Type": resolved.mimeType,
      "Content-Length": String(fileSize),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
