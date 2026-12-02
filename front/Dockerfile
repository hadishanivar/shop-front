# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Next.js production image (multi-stage). Build context = ./front
#
#   docker build -t shop-front ./front
#   docker run --rm -p 3000:3000 -e BACKEND_URL=http://host.docker.internal:5000/api shop-front
#
# NEXT_PUBLIC_API_URL / BACKEND_URL are baked in at build time (see next.config.js),
# so pass them as --build-arg when they differ from the defaults.
# ---------------------------------------------------------------------------

# ---- 1. dependencies -------------------------------------------------------
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---- 2. build --------------------------------------------------------------
FROM node:22-alpine AS builder
WORKDIR /app
ARG NEXT_PUBLIC_API_URL=/api
ARG BACKEND_URL=http://localhost:5000/api
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    BACKEND_URL=$BACKEND_URL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---- 3. production runner (Next.js `output: "standalone"`) -----------------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
# Used by server-side rendering & middleware at runtime (the /api proxy target is baked at build time).
ARG BACKEND_URL=http://localhost:5000/api
ENV BACKEND_URL=$BACKEND_URL

COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public

USER node
EXPOSE 3000
CMD ["node", "server.js"]
