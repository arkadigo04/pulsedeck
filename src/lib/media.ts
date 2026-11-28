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
    return {
      ext,
      mimeType: normalizedMime === "image/jpg" ? "image/jpeg" : normalizedMime,
    };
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

export function resolveLocalMediaFromUrl(mediaUrl: string): {
  filename: string;
  filePath: string;
  mimeType: string;
} | null {
  const cleanPath = mediaUrl.trim().split("?")[0];
  if (!cleanPath.startsWith("/api/media/")) {
    return null;
  }

  const encoded = cleanPath.slice("/api/media/".length);
  let filename: string;
  try {
    filename = decodeURIComponent(encoded);
  } catch {
    return null;
  }

  const resolved = resolveSafeMediaPath(filename);
  if (!resolved) {
    return null;
  }

  return { filename, ...resolved };
}

export function isVideoMediaUrl(mediaUrl: string): boolean {
  const cleanPath = mediaUrl.trim().split("?")[0].toLowerCase();
  return cleanPath.endsWith(".mp4") || cleanPath.endsWith(".mov");
}

function getMediaSigningSecret(): string | null {
  const secret = process.env.AUTH_SECRET?.trim();
  return secret && secret.length > 0 ? secret : null;
}

function computeMediaHmac(filename: string, exp: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${filename}:${exp}`)
    .digest("hex");
}

export function signMediaUrl(filename: string, ttlSeconds = 86400): string {
  const safeName = path.basename(filename);
  const basePath = `/api/media/${encodeURIComponent(safeName)}`;
  const secret = getMediaSigningSecret();

  if (!secret || !SAFE_FILENAME_RE.test(safeName)) {
    return basePath;
  }

  const exp = String(Math.floor(Date.now() / 1000) + ttlSeconds);
  const sig = computeMediaHmac(safeName, exp, secret);
  return `${basePath}?exp=${exp}&sig=${sig}`;
}

export function verifyMediaSignature(
  filename: string,
  exp: string,
  sig: string
): boolean {
  if (!SAFE_FILENAME_RE.test(filename)) return false;
  if (!/^\d+$/.test(exp) || !/^[a-f0-9]{64}$/i.test(sig)) return false;

  const secret = getMediaSigningSecret();
  if (!secret) return false;

  const expSeconds = Number.parseInt(exp, 10);
  if (expSeconds <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expected = computeMediaHmac(filename, exp, secret);
  const a = Buffer.from(sig.toLowerCase(), "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
