FROM node:22-bookworm-slim AS build
RUN corepack enable
WORKDIR /app
COPY . .
RUN pnpm install --no-frozen-lockfile --filter @mayan/web
RUN pnpm --filter @mayan/web build
FROM node:22-bookworm-slim
RUN corepack enable
WORKDIR /app
COPY --from=build /app .
EXPOSE 3000
CMD ["pnpm", "--filter", "@mayan/web", "start"]
