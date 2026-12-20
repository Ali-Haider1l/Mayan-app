# Delivery Roadmap

## Milestone 0 — Foundation
- [x] Confirm platform, backend, and content-source decisions
- [x] Initialize architecture and API documentation
- [ ] Add monorepo workspace and shared TypeScript configuration
- [ ] Add CI, formatting, linting, and test conventions
- [ ] Add local Docker Compose for PostgreSQL and Redis

## Milestone 1 — Backend foundation
- [ ] NestJS API bootstrap and health/readiness endpoints
- [ ] PostgreSQL migrations and Redis connection
- [ ] OpenAPI/Swagger and standard error envelope
- [ ] Request IDs, structured logging, configuration validation

## Milestone 2 — Identity and catalog
- [ ] OTP provider interface and development mock
- [ ] OTP challenge persistence, rate limits, token rotation
- [ ] Users, profiles, and devices
- [ ] Catalog, seasons, episodes, rails, search

## Milestone 3 — Playback foundation
- [ ] Provider adapter interface
- [ ] First-party signed media URL adapter
- [ ] Licensed-provider adapter contract
- [ ] Entitlement and playback session lifecycle
- [ ] HLS/DASH player integration per platform
- [ ] Heartbeat, progress, history, and My List

## Milestone 4 — Media operations
- [ ] Admin upload intents
- [ ] FFmpeg worker and job queue
- [ ] HLS/DASH packaging and private object storage
- [ ] CDN delivery and playback QoE metrics

## Milestone 5 — Commercial and live features
- [ ] Subscription plans and payment provider
- [ ] Signed, idempotent payment webhooks
- [ ] Live channels and EPG
- [ ] Ads integration where contractually permitted
- [ ] DRM integration with a licensed provider

## Milestone 6 — Client applications and production
- [ ] Web application
- [ ] Android application
- [ ] Android TV navigation and player
- [ ] Admin CMS
- [ ] End-to-end, security, load, and device testing
- [ ] Staging and production deployment

## Acceptance principles

A milestone is not complete merely because endpoints compile. It needs automated tests, documented configuration, error handling, authorization checks, and a reproducible local run path. No production provider, SMS, payment, storage, CDN, or DRM integration is considered active until credentials and a contract are configured by the owner.
