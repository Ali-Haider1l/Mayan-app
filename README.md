# Mayan Streaming Platform

Mayan is a multi-platform OTT foundation for Web, Android and Android TV. It is designed for content the operator owns or is licensed to distribute.

## Workspace

- `apps/api`: NestJS API, PostgreSQL/Prisma, authentication, catalog, CMS, playback and billing foundations.
- `apps/web`: Next.js catalogue, watch and Admin Content Studio.
- `apps/mobile`: native Android Compose client with Media3 playback.
- `apps/tv`: Android TV Compose client with D-pad-friendly catalogue navigation and Media3 playback.
- `apps/worker`: BullMQ media worker using FFmpeg for HLS and DASH packaging.
- `apps/edge-worker`: Cloudflare Worker that verifies short-lived playback JWTs and proxies private R2 media.
- `docs`: architecture, API, deployment and integration notes.

## Current implementation

- OTP request/verify foundation with hashed OTP challenges, rotating refresh tokens and logout; the SMS sender remains unconfigured.
- JWT access-token guard checks the active device and current database user role.
- Admin CMS create, edit, publish, unpublish and delete content.
- Presigned S3-compatible video upload, BullMQ transcode queue, FFmpeg HLS/DASH output and media job status.
- Catalog, rails, search, authenticated watch history and My List APIs.
- Subscription plan/payment/entitlement data model and signed webhook verification foundation.
- Playback entitlement checks, four-hour playback JWT and Cloudflare R2 edge verification.
- Prometheus metrics endpoint, readiness endpoint, Docker Compose and CI jobs for API, web, worker/edge and Android builds.

## Important integration status

This repository is **not yet a production-ready OTT service**. External integrations still need real configuration and provider-specific implementation:

- SMS: connect a real SMS provider to the existing `SMS_SENDER` interface.
- Storage: configure an S3-compatible bucket and its CORS rules.
- Playback: deploy the edge Worker and bind it to the same R2 bucket and playback token secret.
- DRM: no Widevine, PlayReady or FairPlay license server/DRM packaging adapter is connected yet. The edge JWT is access control, not DRM.
- Licensed providers: no provider-specific adapters or provider credentials are connected.
- Payments: checkout requires a provider-specific adapter; the current webhook foundation is not a complete payment gateway.
- Android login UX, full profile management, TV-specific polish and app signing/distribution remain.
- Production database migrations, backups, secrets management, alerting and deployment hosting must be configured before launch.

Do not use this system to scrape Toffee or bypass private APIs, DRM or licensing controls.

## Local development

1. Install Node.js 22, pnpm 10, Docker and Android Studio/SDK if building Android clients.
2. Copy `.env.example` to `.env` and replace all placeholder secrets.
3. Configure storage variables and create the R2/S3 bucket before trying media upload.
4. Run `docker compose up --build` for the local development stack.
5. Open the web app at `http://localhost:3000`, API at `http://localhost:3001/api/v1/health`, Prometheus at `http://localhost:9090`, Grafana at `http://localhost:3002`.

The local Compose API uses `prisma db push` for convenience. Do not use that startup command for production. Generate and review a Prisma migration, then deploy with `prisma migrate deploy`.

## Android builds

From `apps/mobile` run `gradle assembleDebug`. From `apps/tv` run `gradle assembleDebug`. Production builds require release signing configuration and HTTPS API/storage endpoints.

## Admin bootstrap

Set `ADMIN_PHONE_NUMBER` and `ADMIN_COUNTRY_CODE` in the API environment, then run the Prisma seed command once to grant the ADMIN role to that account. OTP delivery must be configured before the account can sign in.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API contract and implemented routes](docs/API.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Licensed provider integration](docs/PROVIDER-INTEGRATION.md)
- [Delivery roadmap](docs/DELIVERY-ROADMAP.md)
