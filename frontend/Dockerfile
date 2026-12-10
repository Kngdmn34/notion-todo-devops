# Stage 1: Build — compile Next.js application
FROM node:22-alpine AS build

WORKDIR /app

# Layer cache: install dependencies before copying application code
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG NEXT_PUBLIC_API_URL=/api/v1
ARG NEXT_PUBLIC_APP_NAME=Nofira
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_APP_NAME=$NEXT_PUBLIC_APP_NAME \
    NEXT_TELEMETRY_DISABLED=1

# Server-side origin used by the /status probe and the /api rewrite.
ARG BACKEND_ORIGIN=http://backend:4000
ENV BACKEND_ORIGIN=$BACKEND_ORIGIN

RUN npm run build

# Stage 2: Production — minimal runtime image
FROM node:22-alpine AS production

WORKDIR /app

# Create a non-root user and group
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodeuser -u 1001 -G nodejs

# Layer cache: copy only production dependencies and build output
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=build --chown=nodeuser:nodejs /app/.next ./.next
COPY --from=build --chown=nodeuser:nodejs /app/public ./public

# Switch to non-root user
USER nodeuser

# Runtime configuration
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
EXPOSE 3000

# Health check: verify the Next.js server is responding
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/ || exit 1

CMD ["node_modules/.bin/next", "start", "-p", "3000"]