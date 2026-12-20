# syntax=docker/dockerfile:1
FROM node:26-slim AS base
WORKDIR /app

# Install deps (npm cache is reused across builds via BuildKit cache mount)
COPY package.json package-lock.json* ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --prefer-offline --no-audit --no-fund

# Generate Prisma client (Prisma 7 reads datasource/migration config from prisma.config.ts)
COPY prisma ./prisma
COPY prisma.config.ts ./prisma.config.ts
RUN --mount=type=cache,target=/root/.npm \
    npx prisma generate

# Build
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Runtime defaults
ENV NODE_ENV=production
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
