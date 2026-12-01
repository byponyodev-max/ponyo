FROM node:24-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS development
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0", "--port", "3000"]

FROM node:24-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_PONYO_API_BASE_URL
ARG NEXT_PUBLIC_ADMIN_PORTAL_HOST=admin.byponyo.com
ARG NEXT_PUBLIC_SUPPLIER_PORTAL_HOST=suppliers.byponyo.com
ARG PONYO_LOCAL_PREVIEW=false
ARG PONYO_DEV_API_PROXY=false
ARG PONYO_DEV_API_PROXY_TARGET=http://api:8000
ARG PONYO_ALLOW_CLOUDFLARE_QUICK_TUNNEL=false
RUN test -n "$NEXT_PUBLIC_PONYO_API_BASE_URL" || (echo "Set NEXT_PUBLIC_PONYO_API_BASE_URL at build time." >&2 && exit 1)
ENV NEXT_PUBLIC_PONYO_API_BASE_URL=$NEXT_PUBLIC_PONYO_API_BASE_URL \
    NEXT_PUBLIC_ADMIN_PORTAL_HOST=$NEXT_PUBLIC_ADMIN_PORTAL_HOST \
    NEXT_PUBLIC_SUPPLIER_PORTAL_HOST=$NEXT_PUBLIC_SUPPLIER_PORTAL_HOST \
    PONYO_LOCAL_PREVIEW=$PONYO_LOCAL_PREVIEW \
    PONYO_DEV_API_PROXY=$PONYO_DEV_API_PROXY \
    PONYO_DEV_API_PROXY_TARGET=$PONYO_DEV_API_PROXY_TARGET \
    PONYO_ALLOW_CLOUDFLARE_QUICK_TUNNEL=$PONYO_ALLOW_CLOUDFLARE_QUICK_TUNNEL
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
