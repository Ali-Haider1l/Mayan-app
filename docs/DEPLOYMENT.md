# Deployment and Operations

## Local Docker Compose

Compose is a **development stack**, not a production deployment template.

1. Copy `.env.example` to `.env`.
2. Generate unique secrets (at least 32 random bytes) for JWT access, JWT refresh and playback tokens.
3. Set `ADMIN_PHONE_NUMBER`, `MEDIA_BUCKET`, AWS/R2 credentials, `S3_ENDPOINT`, `PLAYBACK_EDGE_URL`, and `CORS_ORIGIN`.
4. Create an S3-compatible bucket. For Cloudflare R2, set `AWS_REGION=auto` and `S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`.
5. Start the stack with `docker compose up --build`.

The API container runs `prisma db push` only for quick local initialization. Production must use reviewed migration files and `prisma migrate deploy`; do not use `db push` against production.

## First administrator

Set `ADMIN_PHONE_NUMBER` and `ADMIN_COUNTRY_CODE`, then execute:

```bash
pnpm --filter @mayan/api exec prisma db seed
```

The seed grants the ADMIN role to the exact configured phone number. It does not create an OTP or bypass login. Configure a real SMS provider before attempting sign-in.

## Object storage and media worker

- Keep the source and packaged objects in a private bucket.
- Configure bucket CORS to allow the Admin web origin to PUT to presigned URLs with the `Content-Type` header.
- Do not make the bucket public.
- Worker uses FFmpeg installed in its Docker image and creates VOD HLS and DASH outputs.
- Configure memory, disk and concurrency for the actual video sizes; the default worker concurrency is two.
- Failed jobs are retried by BullMQ with exponential backoff. Monitor failed jobs and storage costs.

## Signed playback edge

1. Create an R2 bucket named `mayan-media` or update `apps/edge-worker/wrangler.toml` to match your bucket.
2. From `apps/edge-worker`, install dependencies and deploy with Wrangler.
3. Set the Worker secret `PLAYBACK_TOKEN_SECRET` to exactly the same value used by the API.
4. Set `PLAYBACK_EDGE_URL` to the deployed Worker origin in the API environment.
5. Confirm that an expired or tampered token returns HTTP 401 and that a token cannot read another content ID.

The edge Worker verifies short-lived HS256 playback tokens and proxies only keys under the token's content ID. It also rewrites HLS/DASH segment references so the token is propagated to media requests. This is signed access control; it is **not DRM**.

## Payments, DRM and licensed providers

The database and webhook foundation do not constitute a live payment integration. Implement a provider-specific checkout adapter and verify the provider's documented webhook signature against the raw request body before enabling payments.

No DRM license service is included. Widevine, PlayReady and FairPlay require licensed packaging and license-server integrations. Do not set a fake DRM flag or expose provider master credentials to clients.

Only connect content providers through their approved commercial APIs and contracts. Store provider secrets in a managed secret store, not in database JSON or source control.

## Monitoring

- API readiness: `GET /api/v1/health/ready`
- Prometheus metrics: `GET /api/v1/metrics`
- Prometheus UI: port 9090 in local Compose
- Grafana UI: port 3002 in local Compose

The default Compose Grafana setup is not hardened. Change its admin password, restrict network access, configure persistent storage and add alert rules before any shared deployment.

## Production checklist

- [ ] HTTPS for every public endpoint; no development HTTP origins.
- [ ] Managed PostgreSQL with backups, PITR and reviewed migrations.
- [ ] Managed Redis with authentication, TLS and persistence policy.
- [ ] Private object storage, lifecycle rules, CORS allowlist and CDN configuration.
- [ ] SMS provider, payment gateway, DRM vendor and licensed content provider contracts.
- [ ] Secret manager; rotate JWT, playback, storage and webhook secrets.
- [ ] Admin MFA or equivalent strong authentication and audit trail.
- [ ] Per-account device/concurrency limits and territory/rights enforcement.
- [ ] WAF, API rate limits, upload size/type validation and malware scanning.
- [ ] Metrics dashboards, logs, traces, alerts and incident runbooks.
- [ ] Android release signing, Play Store/TV distribution and app privacy disclosures.
- [ ] Load, security, playback QoE and disaster-recovery tests.
