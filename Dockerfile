FROM node:24-slim AS base
ENV CI=true
RUN npm install --global pnpm@11.1.2
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/

FROM base AS web
RUN pnpm install --frozen-lockfile
COPY packages packages
COPY apps/web apps/web
RUN pnpm build

# Node 24 runs the TypeScript sources directly, so the API has no build step.
FROM base
RUN pnpm install --frozen-lockfile --prod --filter api...
COPY packages packages
COPY apps/api apps/api
COPY --from=web /app/apps/web/dist apps/web/dist
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3333
USER node
EXPOSE 3333
CMD ["node", "apps/api/src/server.ts"]
