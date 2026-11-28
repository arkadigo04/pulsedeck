#!/bin/sh
set -e

mkdir -p /app/data /app/public/uploads

echo "[PulseDeck] Running Prisma migrations..."
prisma migrate deploy

echo "[PulseDeck] Starting Next.js standalone server on port ${PORT:-3000}..."
exec node server.js
