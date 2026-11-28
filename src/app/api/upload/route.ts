import { writeFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import {
  MAX_UPLOAD_BYTES,
  ensureUploadDir,
  generateSafeMediaFilename,
  resolveAllowedMediaType,
} from "@/lib/media";

export async function POST(request: NextRequest) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Se esperaba multipart/form-data." },
      { status: 400 }
    );
  }

  const entry = formData.get("file");
  if (!(entry instanceof File)) {
    return NextResponse.json(
      { error: "No se proporcionó ningún archivo en el campo 'file'." },
      { status: 400 }
    );
  }

  if (entry.size === 0) {
    return NextResponse.json(
      { error: "El archivo está vacío." },
      { status: 400 }
    );
  }

  if (entry.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "El archivo supera el límite máximo de 50MB." },
      { status: 413 }
    );
  }

  const mediaInfo = resolveAllowedMediaType(entry.name, entry.type);
  if (!mediaInfo) {
    return NextResponse.json(
      {
        error:
          "Formato no soportado. Usa imágenes (jpg, png, webp, gif) o vídeos (mp4, mov).",
      },
      { status: 400 }
    );
  }

  const uploadDir = await ensureUploadDir();
  const filename = generateSafeMediaFilename(mediaInfo.ext);
  const destination = path.join(uploadDir, filename);

  const arrayBuffer = await entry.arrayBuffer();
  await writeFile(destination, Buffer.from(arrayBuffer));

  return NextResponse.json(
    {
      url: `/api/media/${filename}`,
      filename,
      mimeType: mediaInfo.mimeType,
    },
    { status: 201 }
  );
}
