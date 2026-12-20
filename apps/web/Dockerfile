FROM node:22-bookworm-slim AS build
ARG NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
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
