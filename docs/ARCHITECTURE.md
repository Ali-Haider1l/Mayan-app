# Mayan Streaming Platform Architecture

## 1. System context

Mayan has three clients: Web, Android, and Android TV. All clients use the same versioned backend API. The backend owns identity, profiles, catalog visibility, entitlement decisions, playback session creation, history, and provider orchestration.

```mermaid
flowchart TD
  WEB[Next.js Web] --> EDGE[API Gateway / TLS]
  AND[Android App] --> EDGE
  TV[Android TV App] --> EDGE
  EDGE --> API[NestJS Modular API]
  API --> PG[(PostgreSQL)]
  API --> REDIS[(Redis)]
  API --> OBJ[Object Storage]
  API --> CDN[CDN]
  API --> PROVIDER[Licensed Content Providers]
  API --> SMS[OTP/SMS Provider]
  API --> PAY[Payment Provider]
  OBJ --> WORKER[Media Processing Worker]
  WORKER --> FF[FFmpeg / Packaging]
  FF --> OBJ
  FF --> CDN
```

## 2. Backend modules

| Module | Responsibilities |
|---|---|
| Auth | OTP challenges, access/refresh tokens, session revocation |
| Users | Account settings, devices, country and language preferences |
| Profiles | Profiles, avatars, maturity settings, profile PIN (optional) |
| Catalog | Movies, series, seasons, episodes, metadata, availability |
| Rails | Homepage layout, banners, curated rows and pagination |
| Search | Full-text search, filters, suggestions |
| Providers | Adapters for licensed catalog and playback providers |
| Playback | Playback authorization, session, heartbeat, progress, stop |
| Entitlements | Free access, subscription, territory, device and concurrency checks |
| History | Continue watching, watch history, completed items |
| My List | Profile-scoped saved content |
| Live TV | Channels, categories, EPG and authorized live playback |
| Subscriptions | Plans, checkout orchestration, webhook handling |
| Ads | Ad decisioning and provider-approved ad tags |
| CMS | Admin workflows, publishing, media upload and moderation |
| Analytics | Playback QoE and product events |
| Notifications | OTP, transactional messages and device notifications |

Keep these as NestJS modules in a modular monolith initially. Split services only when measured scale or team ownership justifies it.

## 3. Client architecture

- Web: Next.js, TypeScript, TanStack Query, responsive accessible UI.
- Android: Expo React Native initially; use native Android modules where DRM, TV input, or playback SDK support requires them.
- Android TV: TV-optimized navigation, D-pad focus management, large controls, and playback lifecycle handling.
- Shared contracts: generated TypeScript API types and runtime schemas.
- Player: Shaka Player on supported web targets; native Android playback adapter for Android/TV where appropriate. Select player implementation by platform capability rather than forcing one library everywhere.

## 4. Playback sequence

1. Client requests `POST /api/v1/playback/sessions` with content and profile IDs.
2. API authenticates the user and checks profile access.
3. Entitlement module checks content status, territory, subscription, device limit, concurrency, and provider restrictions.
4. Provider adapter obtains an authorized playback response, or the first-party media service issues a short-lived signed manifest URL.
5. API returns only client-safe playback data: manifest URL, format, expiry, subtitle/audio metadata, and DRM configuration that is safe to expose.
6. Player obtains DRM licenses directly through the configured license integration, using provider-approved credentials/tokens. Secrets remain server-side.
7. Client sends periodic heartbeat and progress updates.
8. Session stop or expiry releases concurrency reservations.

Never scrape, reuse, or bypass another service's private endpoints, tokens, DRM, or access controls. Integrate only media the operator owns or is licensed to distribute.

## 5. Media ingestion

```mermaid
flowchart LR
  U[Admin upload] --> V[Validate file]
  V --> Q[Queue job]
  Q --> W[Worker]
  W --> T[Transcode renditions]
  T --> P[Package HLS/DASH]
  P --> S[Store manifests and segments]
  S --> C[CDN publish]
  C --> R[Mark asset ready]
```

Suggested renditions are configurable per source and device capability. Start with a conservative ladder (for example 360p, 480p, 720p, 1080p where source quality permits). Store source files and outputs in private object storage; expose playback only through signed CDN delivery. DRM packaging is a separate licensed integration, not a substitute for authorization.

## 6. Data ownership

PostgreSQL is the source of truth for users, profiles, catalog metadata, rights windows, subscriptions, playback sessions, and viewing progress. Redis is for ephemeral OTP/session state, rate limits, short-lived caches, locks, and concurrency coordination. Object storage holds media and artwork. CDN delivers packaged media.

## 7. Reliability and observability

- Structured logs with request ID, user ID (non-sensitive), session ID, and provider correlation ID.
- Metrics: API latency/error rate, queue age, transcode failures, startup time, rebuffer ratio, playback failures, CDN errors.
- Distributed tracing across API, worker, and provider adapters.
- Idempotency keys for checkout and webhook processing.
- Retry transient provider and worker failures with bounded exponential backoff.
- Dead-letter queue and admin retry path for failed media jobs.
- Health/readiness endpoints and graceful shutdown.

## 8. Deployment boundaries

Use separate environments for development, staging, and production. Store secrets in a managed secret store. CI should run lint, type-check, unit tests, integration tests, and dependency/security checks. Deploy API, worker, web, and admin independently while keeping shared contracts versioned.
