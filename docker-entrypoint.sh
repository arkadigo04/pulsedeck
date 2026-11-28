#!/bin/sh
set -e

UPLOAD_PATH="${UPLOAD_DIR:-/app/uploads}"
mkdir -p /app/data "$UPLOAD_PATH"

run_prisma() {
  echo "[PulseDeck] Applying Prisma schema / migrations..."
  npx --no-install prisma migrate deploy || npx --no-install prisma db push
}

if [ "$(id -u)" = "0" ]; then
  chown -R nextjs:nodejs /app/data "$UPLOAD_PATH"
  su-exec nextjs:nodejs sh -c "npx --no-install prisma migrate deploy || npx --no-install prisma db push"
  echo "[PulseDeck] Starting Next.js standalone server on ${HOSTNAME:-0.0.0.0}:${PORT:-3000}..."
  exec su-exec nextjs:nodejs node server.js
else
  run_prisma
  echo "[PulseDeck] Starting Next.js standalone server on ${HOSTNAME:-0.0.0.0}:${PORT:-3000}..."
  exec node server.js
fi
