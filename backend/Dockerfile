# Stage 1: Build — compile TypeScript to JavaScript
FROM node:22-alpine AS builder

WORKDIR /app

# Install system deps needed for native modules (prisma engine, bcrypt)
RUN apk add --no-cache python3 make g++

# Layer cache: install all dependencies (including dev) for compilation
COPY package.json package-lock.json ./
RUN npm ci

# Generate Prisma client from schema
COPY schema.prisma ./
RUN npx prisma generate --schema ./schema.prisma

# Copy application source and compile
COPY tsconfig.json ./
COPY src ./src
RUN npx tsc

# Stage 2: Production — minimal runtime image
FROM node:22-alpine AS production

WORKDIR /app

# Create a non-root user and group
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodeuser -u 1001 -G nodejs

# Layer cache: install only production dependencies
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy compiled output and Prisma client from builder
COPY --from=builder --chown=nodeuser:nodejs /app/dist ./dist
COPY --from=builder --chown=nodeuser:nodejs /app/node_modules/.prisma ./node_modules/.prisma

# Switch to non-root user
USER nodeuser

# Runtime configuration
ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

# Health check: verify the API is responding
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:4000/health/live || exit 1

CMD ["node", "dist/index.js"]