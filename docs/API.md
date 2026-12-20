# Mayan API Contract (v1)

Base path: `/api/v1`

All timestamps are ISO-8601 UTC. JSON responses use a consistent envelope:

```json
{
  "data": {},
  "meta": { "requestId": "req_..." },
  "error": null
}
```

Errors use `{ "data": null, "meta": { "requestId": "..." }, "error": { "code": "SOME_CODE", "message": "Human-readable message", "details": [] } }`.

Authentication: `Authorization: Bearer <access-token>`. Refresh tokens should be rotated, stored securely by clients, and revocable. Use pagination with `limit` and opaque `cursor` parameters. Mutating requests should support `Idempotency-Key` where retries could create duplicate effects.

## Authentication and account

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/otp/request` | Request OTP |
| POST | `/auth/otp/verify` | Verify challenge and issue session |
| POST | `/auth/token/refresh` | Rotate refresh token |
| POST | `/auth/logout` | Revoke current session |
| POST | `/auth/logout-all` | Revoke all sessions |
| GET | `/users/me` | Current account |
| PATCH | `/users/me` | Update account preferences |
| GET | `/users/me/devices` | List registered devices |
| DELETE | `/users/me/devices/:deviceId` | Revoke device |

OTP request body: `{ "phoneNumber": "+8801XXXXXXXXX", "countryCode": "BD" }`.
OTP verify body: `{ "challengeId": "opaque-id", "code": "123456", "device": { "platform": "android", "appVersion": "1.0.0" } }`.
Never return the OTP in API responses or logs. Store a one-way hash, expire challenges, limit attempts, and rate-limit by phone, IP, and device.

## Profiles

| Method | Path | Purpose |
|---|---|---|
| GET | `/profiles` | List profiles |
| POST | `/profiles` | Create profile |
| GET | `/profiles/:profileId` | Profile details |
| PATCH | `/profiles/:profileId` | Update profile |
| DELETE | `/profiles/:profileId` | Delete profile |

## Catalog and discovery

| Method | Path | Purpose |
|---|---|---|
| GET | `/home` | Homepage sections/rails |
| GET | `/rails/:railId` | Paginated rail items |
| GET | `/contents` | Filtered catalog |
| GET | `/contents/:contentId` | Content details |
| GET | `/contents/:contentId/related` | Related content |
| GET | `/series/:seriesId/seasons` | Seasons |
| GET | `/seasons/:seasonId/episodes` | Paginated episodes |
| GET | `/categories` | Categories |
| GET | `/search` | Search, query parameter `q` |
| GET | `/search/suggestions` | Search suggestions |

Content types: `MOVIE`, `SERIES`, `EPISODE`, `LIVE_CHANNEL`, `CLIP`. Catalog responses must omit unpublished assets and enforce rights windows and territory visibility.

## Playback

| Method | Path | Purpose |
|---|---|---|
| POST | `/playback/sessions` | Authorize content and create session |
| GET | `/playback/sessions/:sessionId` | Get active session |
| POST | `/playback/sessions/:sessionId/heartbeat` | Keep session alive |
| PUT | `/playback/sessions/:sessionId/progress` | Save progress |
| POST | `/playback/sessions/:sessionId/stop` | End session |

Create session body:

```json
{
  "contentId": "content_123",
  "profileId": "profile_123",
  "deviceId": "device_123",
  "capabilities": {
    "formats": ["DASH", "HLS"],
    "drm": ["WIDEVINE"],
    "maxHeight": 1080
  }
}
```

Client-safe response example:

```json
{
  "sessionId": "ps_123",
  "status": "AUTHORIZED",
  "playback": {
    "format": "DASH",
    "manifestUrl": "https://cdn.example.invalid/signed/manifest.mpd",
    "expiresAt": "2026-12-20T18:00:00Z"
  },
  "drm": {
    "type": "WIDEVINE",
    "licenseUrl": "https://license.example.invalid/widevine"
  },
  "tracks": {
    "subtitles": [],
    "audio": []
  },
  "heartbeatIntervalSeconds": 30
}
```

The URLs above are placeholders, not live endpoints. Provider adapters must return only authorized URLs and client-safe DRM configuration. Do not send provider secrets to clients. DRM license requests must be validated by the licensed license service.

Heartbeat body: `{ "positionSeconds": 125, "state": "PLAYING" }`.
Progress body: `{ "positionSeconds": 125, "durationSeconds": 3600, "completed": false }`.

## History and personal library

| Method | Path | Purpose |
|---|---|---|
| GET | `/profiles/:profileId/history` | Watch history |
| GET | `/profiles/:profileId/continue-watching` | Continue watching |
| GET | `/profiles/:profileId/watch-again` | Completed content |
| GET | `/profiles/:profileId/my-list` | Saved content |
| PUT | `/profiles/:profileId/my-list/:contentId` | Add to list |
| DELETE | `/profiles/:profileId/my-list/:contentId` | Remove from list |

## Live TV and EPG

| Method | Path | Purpose |
|---|---|---|
| GET | `/live/channels` | Available channels |
| GET | `/live/channels/:channelId` | Channel details |
| POST | `/live/channels/:channelId/playback` | Authorized live playback |
| GET | `/live/categories` | Channel categories |
| GET | `/live/epg` | EPG by channel and time range |

## Plans, subscriptions, and entitlement

| Method | Path | Purpose |
|---|---|---|
| GET | `/plans` | Public plans |
| GET | `/subscriptions/me` | Current subscription |
| POST | `/subscriptions/checkout` | Create provider checkout |
| GET | `/subscriptions/me/history` | Subscription history |
| GET | `/entitlements/:contentId` | Check access |

Payment provider webhooks are server-to-server endpoints under `/webhooks/payments/:provider`. Verify signatures, enforce idempotency, and never trust client-submitted payment status.

## Admin CMS (admin role required)

| Method | Path | Purpose |
|---|---|---|
| POST | `/admin/media/upload-intents` | Create signed upload |
| POST | `/admin/media/:assetId/complete` | Complete upload and queue processing |
| GET | `/admin/media/jobs/:jobId` | Processing status |
| POST | `/admin/contents` | Create content metadata |
| PATCH | `/admin/contents/:contentId` | Update metadata |
| POST | `/admin/contents/:contentId/publish` | Publish after validation |
| CRUD | `/admin/rails` | Manage homepage rails |
| CRUD | `/admin/live/channels` | Manage live channels |
| CRUD | `/admin/providers` | Configure licensed provider adapters |

## Standard access decisions

- `FREE_CONTENT`
- `ACTIVE_SUBSCRIPTION`
- `LOGIN_REQUIRED`
- `SUBSCRIPTION_REQUIRED`
- `REGION_BLOCKED`
- `DEVICE_LIMIT_REACHED`
- `CONCURRENCY_LIMIT_REACHED`
- `CONTENT_UNAVAILABLE`

## Versioning and compatibility

Keep the API under `/api/v1`. Add optional response fields compatibly; use a new version for breaking changes. Publish an OpenAPI specification and generate clients from it.


## Implemented routes in the current repository

- `GET /api/v1/catalog?type=MOVIE&category=drama&limit=24`
- `GET /api/v1/catalog/:slug`
- `GET /api/v1/rails?platform=web`
- `GET /api/v1/search?q=keyword&limit=20`
- `GET /api/v1/history?profileId=...` (Bearer token required)
- `POST /api/v1/history` (Bearer token required; user ID comes from token)
- `GET /api/v1/my-list?profileId=...` (Bearer token required)
- `POST /api/v1/my-list` (Bearer token required; user ID comes from token)
- `DELETE /api/v1/my-list/:contentId?profileId=...` (Bearer token required)
- `GET /api/v1/admin/content` (ADMIN)
- `POST /api/v1/admin/content` (ADMIN)
- `PATCH /api/v1/admin/content/:id` (ADMIN)
- `POST /api/v1/admin/content/:id/publish` and `/unpublish` (ADMIN)
- `DELETE /api/v1/admin/content/:id` (ADMIN)
- `POST /api/v1/admin/media/upload-url` and `/transcode` (ADMIN)
- `GET /api/v1/admin/media/jobs` (ADMIN)
- `POST /api/v1/playback/sessions` and `DELETE /api/v1/playback/sessions/:id` (Bearer token)
- `GET /api/v1/billing/plans`, `GET /api/v1/billing/me`, `POST /api/v1/billing/checkout`, `POST /api/v1/billing/webhook`
- `GET /api/v1/admin/plans`, `POST /api/v1/admin/plans`, `PATCH /api/v1/admin/plans/:id` (ADMIN)
- `POST /api/v1/admin/entitlements`, `DELETE /api/v1/admin/entitlements/:id` (ADMIN)
- `GET /api/v1/admin/providers`, `POST /api/v1/admin/providers`, `PATCH /api/v1/admin/providers/:id` (ADMIN)
- `GET /api/v1/health/ready`, `GET /api/v1/metrics`

The catalog routes only return published content. History, My List, playback and admin routes use JWT authentication and enforce account/profile ownership checks. Admin routes additionally require the database-backed ADMIN role. The media upload flow requires configured S3-compatible storage and browser CORS rules.

## Required production integrations

The API does not include a working SMS vendor, payment checkout adapter, DRM license server or provider credentials. A generic allowlisted HTTPS JSON provider adapter and a signed R2 playback edge are present, but each commercial provider must be configured and tested against its own contract. Checkout deliberately fails closed until a provider-specific payment adapter is registered. The signed edge token is not DRM. Never scrape Toffee or attempt to bypass its private APIs, DRM, or access controls.
