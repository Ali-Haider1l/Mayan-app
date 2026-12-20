FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app
COPY . .
RUN pnpm install --no-frozen-lockfile --filter @mayan/worker
RUN pnpm --filter @mayan/worker prisma:generate
CMD ["pnpm", "--filter", "@mayan/worker", "start"]
