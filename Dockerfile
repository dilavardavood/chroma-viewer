# Stage 1 – Build
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2 – Runtime
# Must use Debian (glibc) — workerd binary is incompatible with Alpine (musl libc)
FROM node:22-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Install wrangler globally (workerd requires glibc, hence node:22-slim not alpine)
RUN npm install -g wrangler

# Copy built worker output and wrangler config
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/wrangler.jsonc ./wrangler.jsonc

EXPOSE 3000

# Serve using wrangler dev (Miniflare / workerd local runtime)
# --no-bundle: use the already-built dist/ as-is
# --ip 0.0.0.0: bind all interfaces so Docker exposes the port correctly
CMD ["wrangler", "dev", "dist/server/index.js", "--port", "3000", "--ip", "0.0.0.0", "--no-bundle"]