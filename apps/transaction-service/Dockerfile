# syntax=docker/dockerfile:1

FROM node:20-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json* ./
COPY packages/shared-kernel/package.json ./packages/shared-kernel/
COPY apps/transaction-service/package.json ./apps/transaction-service/
RUN npm ci --workspace=@fintech/shared-kernel --workspace=@fintech/transaction-service --include-workspace-root || \
    npm install --workspace=@fintech/shared-kernel --workspace=@fintech/transaction-service --include-workspace-root

FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/shared-kernel ./packages/shared-kernel
COPY apps/transaction-service ./apps/transaction-service
RUN find . -name '*.tsbuildinfo' -delete && \
    npm run build --workspace=@fintech/shared-kernel && \
    npm run build --workspace=@fintech/transaction-service

FROM node:20-alpine AS api
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages/shared-kernel/dist ./packages/shared-kernel/dist
COPY --from=build /app/packages/shared-kernel/package.json ./packages/shared-kernel/package.json
COPY --from=build /app/apps/transaction-service/dist ./apps/transaction-service/dist
COPY --from=build /app/apps/transaction-service/package.json ./apps/transaction-service/package.json
WORKDIR /app/apps/transaction-service
EXPOSE 3003
CMD ["node", "dist/main.js"]

FROM node:20-alpine AS worker
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages/shared-kernel/dist ./packages/shared-kernel/dist
COPY --from=build /app/packages/shared-kernel/package.json ./packages/shared-kernel/package.json
COPY --from=build /app/apps/transaction-service/dist ./apps/transaction-service/dist
COPY --from=build /app/apps/transaction-service/package.json ./apps/transaction-service/package.json
WORKDIR /app/apps/transaction-service
CMD ["node", "dist/worker.main.js"]
