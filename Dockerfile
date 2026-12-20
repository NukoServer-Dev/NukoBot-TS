# syntax=docker/dockerfile:1
FROM node:26-slim AS base
WORKDIR /app

# Install deps
COPY package.json package-lock.json* ./
RUN npm ci

# Generate Prisma client
COPY prisma ./prisma
RUN npx prisma generate

# Build
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Runtime defaults
ENV NODE_ENV=production
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
