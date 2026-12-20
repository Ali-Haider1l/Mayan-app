FROM node:22-bookworm-slim
RUN corepack enable
WORKDIR /app
COPY . .
RUN pnpm install --no-frozen-lockfile --filter @mayan/api
RUN pnpm --filter @mayan/api prisma:generate
RUN pnpm --filter @mayan/api build
EXPOSE 3001
CMD ["pnpm", "--filter", "@mayan/api", "start:prod"]
