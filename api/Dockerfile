# ============================================================
# Stage 1: Builder
# Compiles TypeScript source → dist/ using NestJS CLI.
# ============================================================
FROM node:22-alpine AS builder

# argon2 requires native compilation (gyp)
RUN apk add --no-cache python3 make g++

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ============================================================
# Stage 2: Production runner
# Only ships compiled dist/, production node_modules, and no
# build toolchain — minimises attack surface and image size.
# ============================================================
FROM node:22-alpine AS runner

# argon2 native addon must be present in final image too
RUN apk add --no-cache python3 make g++

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD wget -qO- http://localhost:5000/api/v1/health || exit 1

CMD ["node", "dist/main.js"]

