# syntax=docker/dockerfile:1

FROM node:22-alpine AS root-deps
WORKDIR /workspace
COPY package*.json ./
RUN npm ci

FROM node:22-alpine AS root-builder
WORKDIR /workspace
COPY tsconfig.json ./
COPY src ./src
COPY src/output ./src/output
RUN npm run build

FROM node:22-alpine AS web-deps
WORKDIR /workspace/web
COPY web/package*.json ./
RUN npm ci

FROM node:22-alpine AS web-builder
WORKDIR /workspace/web
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL=postgresql://trendlab:trendlab@trendlab-postgres:5432/trendlab
ENV TRENDLAB_DATABASE_URL=postgres://trendlab:trendlab@trendlab-postgres:5432/trendlab
COPY --from=web-deps /workspace/web/node_modules ./node_modules
COPY web .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app/web
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL=postgresql://trendlab:trendlab@trendlab-postgres:5432/trendlab
ENV TRENDLAB_DATABASE_URL=postgres://trendlab:trendlab@trendlab-postgres:5432/trendlab
ENV TRENDLAB_PROJECT_ROOT=/app
ENV TRENDLAB_EVALUATION_SCRIPT=/app/dist/src/scripts/run-evaluation-job.js
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup -S nodejs && adduser -S nextjs -G nodejs

COPY --from=web-builder --chown=nextjs:nodejs /workspace/web/.next/standalone ./
COPY --from=web-builder --chown=nextjs:nodejs /workspace/web/.next/static ./.next/static
COPY --from=web-builder --chown=nextjs:nodejs /workspace/web/public ./public

COPY --from=root-deps --chown=nextjs:nodejs /workspace/node_modules /app/node_modules
COPY --from=root-builder --chown=nextjs:nodejs /workspace/dist /app/dist
COPY --from=root-builder --chown=nextjs:nodejs /workspace/package.json /app/package.json

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
