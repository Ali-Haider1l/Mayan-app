# Mayan Streaming Platform

A multi-platform OTT streaming platform for Web, Android, and Android TV.

## Product decisions

- Clients: responsive Web, Android, Android TV
- Backend: NestJS modular API
- Data: PostgreSQL + Redis
- Playback: Shaka Player with HLS/DASH support
- Video pipeline: FFmpeg workers, object storage, CDN
- Content sources: owner-uploaded media and authorized/licensed providers

## Repository status

This repository is being initialized. The first milestone establishes the architecture and API contracts before implementing runtime services.

## Planned workspace

```text
apps/
  web/       Next.js web client
  mobile/    Expo Android client
  tv/        Android TV client
  api/       NestJS backend
  worker/    FFmpeg processing worker
  admin/     Admin CMS
packages/
  contracts/ Shared API schemas and types
  player/    Shared playback contracts and utilities
  ui/        Shared design system
docs/
  ARCHITECTURE.md
  API.md
  DELIVERY-ROADMAP.md
```

## Core capabilities

- Mobile OTP authentication and profile management
- Home rails, search, movies, series, seasons, episodes, and live channels
- Authorized playback sessions for HLS and DASH
- Subtitle and audio-track selection
- Watch history, continue watching, and My List
- Subscription and entitlement checks
- Admin content management and video processing
- Provider integrations for licensed content

## Security principles

- Never expose provider credentials, storage secrets, or DRM secrets to clients.
- Verify playback entitlement on the server before issuing short-lived playback access.
- Use signed media URLs and provider-approved playback integrations.
- Store only OTP hashes and enforce expiry, attempt limits, and rate limits.
- Verify payment webhooks and make webhook processing idempotent.
- Respect each content provider's licensing, territory, device, and concurrency rules.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API contract](docs/API.md)
- [Delivery roadmap](docs/DELIVERY-ROADMAP.md)

## Status

Architecture, identity foundation, catalog read APIs, home rails, search, watch history, and My List foundations are committed. This is not yet a production-ready streaming service: SMS delivery, authenticated authorization guards, admin CMS, playback provider adapters, DRM, payment, object storage/CDN, Redis-backed rate limiting, client applications, and deployment credentials remain to be integrated. Do not expose the current history/My List endpoints publicly until ownership checks and JWT guards are added.
