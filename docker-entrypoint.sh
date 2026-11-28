#!/bin/sh
set -e

mkdir -p /app/data "${UPLOAD_DIR:-/app/uploads}"

echo "[PulseDeck] Running Prisma migrations..."
prisma migrate deploy

echo "[PulseDeck] Starting Next.js standalone server on port ${PORT:-3000}..."
exec node server.js
