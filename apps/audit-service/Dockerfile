# syntax=docker/dockerfile:1

FROM node:20-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json* ./
COPY packages/shared-kernel/package.json ./packages/shared-kernel/
COPY apps/audit-service/package.json ./apps/audit-service/
RUN npm ci --workspace=@fintech/shared-kernel --workspace=@fintech/audit-service --include-workspace-root || \
    npm install --workspace=@fintech/shared-kernel --workspace=@fintech/audit-service --include-workspace-root

FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/shared-kernel ./packages/shared-kernel
COPY apps/audit-service ./apps/audit-service
RUN find . -name '*.tsbuildinfo' -delete && \
    npm run build --workspace=@fintech/shared-kernel && \
    npm run build --workspace=@fintech/audit-service

FROM node:20-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages/shared-kernel/dist ./packages/shared-kernel/dist
COPY --from=build /app/packages/shared-kernel/package.json ./packages/shared-kernel/package.json
COPY --from=build /app/apps/audit-service/dist ./apps/audit-service/dist
COPY --from=build /app/apps/audit-service/package.json ./apps/audit-service/package.json
WORKDIR /app/apps/audit-service
EXPOSE 3004
CMD ["node", "dist/main.js"]
