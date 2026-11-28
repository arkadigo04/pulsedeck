import crypto from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50MB

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "video/mp4": ".mp4",
  "video/quicktime": ".mov",
};

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
};

const SAFE_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif|mp4|mov)$/i;

export function getUploadDir(): string {
  return path.resolve(process.env.UPLOAD_DIR || "./uploads");
}

export async function ensureUploadDir(): Promise<string> {
  const dir = getUploadDir();
  await mkdir(dir, { recursive: true });
  return dir;
}

export function resolveAllowedMediaType(
  originalName: string,
  mimeType: string
): { ext: string; mimeType: string } | null {
  const normalizedMime = mimeType.toLowerCase().trim();
  const rawExt = path.extname(originalName).toLowerCase();

  if (normalizedMime && MIME_TO_EXT[normalizedMime]) {
    const ext =
      rawExt && EXT_TO_MIME[rawExt] === normalizedMime
        ? rawExt
        : MIME_TO_EXT[normalizedMime];
    return { ext, mimeType: normalizedMime === "image/jpg" ? "image/jpeg" : normalizedMime };
  }

  if (rawExt && EXT_TO_MIME[rawExt]) {
    return { ext: rawExt, mimeType: EXT_TO_MIME[rawExt] };
  }

  return null;
}

export function generateSafeMediaFilename(ext: string): string {
  const sanitizedExt = ext.toLowerCase();
  return `${crypto.randomUUID()}${sanitizedExt}`;
}

export function resolveSafeMediaPath(filename: string): {
  filePath: string;
  mimeType: string;
} | null {
  if (!SAFE_FILENAME_RE.test(filename)) {
    return null;
  }

  const uploadDir = getUploadDir();
  const resolved = path.resolve(uploadDir, filename);
  if (!resolved.startsWith(`${uploadDir}${path.sep}`)) {
    return null;
  }

  const ext = path.extname(filename).toLowerCase();
  const mimeType = EXT_TO_MIME[ext];
  if (!mimeType) {
    return null;
  }

  return { filePath: resolved, mimeType };
}
