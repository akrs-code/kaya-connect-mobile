# ============================================================
# Stage 1: Builder
# Installs dependencies and compiles the Expo web bundle.
# Uses node:22-alpine for a lightweight, reproducible base.
# ============================================================
FROM node:22-alpine AS builder
RUN npm install --global npm@12.2.3 --no-audit --no-fund

WORKDIR /app

# Layer dependency install separately from source copy so Docker
# cache is not busted on every code change.
COPY package.json package-lock.json ./

RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts --prefer-offline --no-audit --no-fund

# Copy the rest of the source after deps are installed
COPY . .

# Inject the runtime API URL at build time via build arg.
# Override with: docker build --build-arg EXPO_PUBLIC_API_URL=https://api.yourdomain.com ...
ARG EXPO_PUBLIC_API_URL=http://localhost:5000/api/v1
ARG EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME
ARG EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET
ENV EXPO_PUBLIC_API_URL=${EXPO_PUBLIC_API_URL}
ENV EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME=${EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME} \
    EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET=${EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET}

# Export Expo web bundle to /app/dist
RUN npx expo export --platform web --output-dir dist
RUN test -s dist/index.html

# ============================================================
# Stage 2: Production server
# Serves the compiled static bundle with a minimal express server.
# Final image has no build tools, dev deps, or source code.
# ============================================================
FROM node:22-alpine AS runner

WORKDIR /app

# Install only the serve utility — zero runtime deps from app
RUN npm install -g serve@14

# Copy compiled web bundle from builder stage
COPY --from=builder /app/dist ./dist

EXPOSE 3000

# Health check: verifies the web server responds within 10s
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:3000/ || exit 1

# --single enables SPA routing (all 404s fallback to index.html)
CMD ["serve", "-s", "dist", "-l", "3000"]

