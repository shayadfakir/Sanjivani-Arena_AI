# ========================================================
# ClassQuiz API — Production Multi-Stage Dockerfile
# ========================================================

# Stage 1: Builder
FROM node:22-bookworm-slim AS builder

WORKDIR /app

# Install build dependencies for native compilation (Argon2)
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Copy package manifests
COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY apps/api/package*.json ./apps/api/
COPY apps/web/package*.json ./apps/web/

# Install all dependencies including build tooling
RUN npm ci

# Copy source trees
COPY tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

# Compile shared package, then API server
RUN npm run build --workspace=@classquiz/shared
RUN npm run build --workspace=@classquiz/api

# Stage 2: Production Runner
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5000
ENV HOST=0.0.0.0

# Install runtime dependencies for healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Create unprivileged application user
RUN groupadd -g 1001 classquiz && useradd -u 1001 -g classquiz -s /bin/sh classquiz

# Copy manifests and install production dependencies only
COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY apps/api/package*.json ./apps/api/

RUN npm ci --omit=dev

# Copy compiled artifacts from builder stage
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/api/dist ./apps/api/dist

# Secure file permissions
RUN chown -R classquiz:classquiz /app

USER classquiz

EXPOSE 5000

# Health check probing the /api/health endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:5000/api/health || exit 1

WORKDIR /app/apps/api

CMD ["node", "dist/index.js"]
