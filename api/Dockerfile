FROM node:22-alpine AS base
RUN npm install --global npm@12.2.3 --no-audit --no-fund

# ============================================================
# Stage 1: Builder
# Compiles TypeScript source → dist/ using NestJS CLI.
# ============================================================
FROM base AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --prefer-offline --no-audit --no-fund

COPY . .
RUN npm run build

# ============================================================
# Stage 2: Production runner
# Only ships compiled dist/, production node_modules, and no
# build toolchain — minimises attack surface and image size.
# ============================================================
FROM base AS runner

WORKDIR /app

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --prefer-offline --no-audit --no-fund
# Verify the packaged Alpine binary loads in the production image.
RUN node -e "require('argon2')"

COPY --from=builder /app/dist ./dist

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD wget -qO- http://localhost:5000/api/v1/health || exit 1

CMD ["node", "dist/main.js"]

