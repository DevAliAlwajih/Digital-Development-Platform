# ==========================================
# STAGE 1: Build the frontend (Vite + React)
# ==========================================
FROM node:20-bookworm-slim AS frontend-builder
WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ==========================================
# STAGE 2: Build the backend (NestJS + Prisma)
# ==========================================
FROM node:20-bookworm-slim AS backend-builder
WORKDIR /app/backend

COPY backend/package*.json ./
RUN npm ci

COPY backend/prisma ./prisma/
RUN npx prisma generate

COPY backend/ ./
RUN npm run build

# Pre-compile the seed script so it runs with plain Node in production
RUN npx tsc prisma/seed.ts --outDir dist/prisma --module commonjs --target es2021 --esModuleInterop

# ==========================================
# STAGE 3: Production runner
# ==========================================
FROM node:20-bookworm-slim AS runner

# Install OpenSSL (required by Prisma engine) and curl (for healthcheck)
RUN apt-get update && apt-get install -y --no-install-recommends \
    openssl \
    ca-certificates \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NODE_ENV=production \
    PORT=5000 \
    UPLOADS_DIR=/data/uploads \
    FRONTEND_DIST=/app/frontend/dist

# Install production dependencies only
COPY backend/package*.json ./
RUN npm ci --omit=dev

# Copy generated Prisma client and schema
COPY --from=backend-builder /app/backend/prisma ./prisma
COPY --from=backend-builder /app/backend/node_modules/.prisma ./node_modules/.prisma
COPY --from=backend-builder /app/backend/node_modules/@prisma ./node_modules/@prisma

# Copy compiled backend output
COPY --from=backend-builder /app/backend/dist ./dist

# Copy compiled frontend output
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

# Copy entrypoint script
COPY entrypoint.sh ./entrypoint.sh
RUN chmod +x ./entrypoint.sh

# Create uploads directory and assign ownership to non-root node user
RUN mkdir -p /data/uploads && chown -R node:node /app /data/uploads

USER node

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -f http://localhost:5000/api/health || exit 1

ENTRYPOINT ["./entrypoint.sh"]
