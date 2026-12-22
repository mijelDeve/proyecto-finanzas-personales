# syntax=docker/dockerfile:1.7

# ---------- base ----------
FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat tzdata
ENV TZ=America/Lima \
    NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# ---------- dependencias ----------
FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# ---------- desarrollo (docker compose --profile dev) ----------
FROM deps AS dev
ENV NODE_ENV=development
COPY . .
EXPOSE 3000
CMD ["sh", "-c", "node scripts/migrate.mjs && npx next dev --hostname 0.0.0.0"]

# ---------- pruebas ----------
FROM deps AS test
COPY . .
RUN npx tsc --noEmit && npx vitest run

# ---------- build ----------
FROM deps AS builder
COPY . .
RUN npm run build

# ---------- producción ----------
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs

# Salida standalone de Next: servidor + solo las dependencias que usa
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
# Migraciones (usan el mismo paquete pg que trae el standalone)
COPY --from=builder --chown=nextjs:nodejs /app/migrations ./migrations
COPY --from=builder --chown=nextjs:nodejs /app/scripts/migrate.mjs /app/scripts/sincronizar.mjs ./scripts/

USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/salud >/dev/null || exit 1

CMD ["sh", "-c", "node scripts/migrate.mjs && node server.js"]
