# Licensed Provider and DRM Integration

Mayan only integrates content that the operator owns or is contractually authorized to distribute.

## Adapter boundary

A provider adapter should accept an internal content ID, authenticated user, device, profile, region and client capabilities. It should return a short-lived provider playback session with:

- Manifest URL and format (HLS or DASH).
- Expiry time and provider session reference.
- Client-safe DRM scheme and license URL, where contractually supported.
- Short-lived per-session license authorization data, if the DRM vendor requires it.
- Audio/subtitle track metadata and ad configuration when supplied by the provider.

The adapter must not return provider master API keys, long-lived bearer tokens, private signing keys or raw credential objects.

## Provider contract to implement

```ts
export interface PlaybackProviderAdapter {
  readonly providerCode: string;
  createSession(input: {
    providerContentId: string;
    userId: string;
    deviceId: string;
    profileId: string;
    countryCode: string;
    formats: Array<'HLS' | 'DASH'>;
    drmSystems: Array<'WIDEVINE' | 'PLAYREADY' | 'FAIRPLAY'>;
  }): Promise<{
    manifestUrl: string;
    format: 'HLS' | 'DASH';
    expiresAt: Date;
    drm?: {
      system: 'WIDEVINE' | 'PLAYREADY' | 'FAIRPLAY';
      licenseUrl: string;
      requestToken?: string;
    };
  }>;
  revokeSession(providerSessionId: string): Promise<void>;
}
```

## Required checks

1. Validate content rights windows, territory, subscription, device and concurrency before contacting a provider.
2. Use HTTPS and an explicit provider host allowlist to prevent SSRF.
3. Keep credentials in environment/secret manager and rotate them.
4. Set strict request timeouts and bounded retries; do not retry non-idempotent session creation without an idempotency key.
5. Validate provider response URLs and expiry before returning them to a client.
6. Persist provider session IDs and revoke sessions when playback ends.
7. Record provider correlation IDs and playback QoE without logging secrets.
8. Use the provider's approved DRM license protocol and platform-specific DRM stack.

## DRM platform notes

- Android phones and Android TV typically use Media3/ExoPlayer with Widevine when supported by the device and license provider.
- Web browsers require EME-compatible DRM and a player/license integration supported by the target browser.
- Apple platforms generally require FairPlay and the provider's approved certificate/license workflow.

The current Mayan edge worker validates signed playback access for first-party R2 HLS/DASH files. It does not encrypt media, issue DRM licenses or replace Widevine/PlayReady/FairPlay.

## Generic HTTP adapter currently implemented

The API includes an initial `HTTP_JSON` adapter. Create an admin provider with a non-secret config object like:

```json
{
  "baseUrl": "https://provider.example",
  "apiKeyEnv": "MAYAN_PROVIDER_VENDOR_API_KEY",
  "allowedHosts": ["provider.example", "cdn.provider.example", "license.provider.example"]
}
```

Put the credential only in the API environment/secret manager under the configured environment variable name. The adapter sends a server-to-server POST to `/playback/sessions` with the mapped provider content ID, Mayan user/device/profile identifiers and country code. It expects a response shaped like:

```json
{
  "manifestUrl": "https://cdn.provider.example/title/master.m3u8",
  "format": "HLS",
  "expiresAt": "2026-12-20T18:00:00Z",
  "drm": {
    "system": "WIDEVINE",
    "licenseUrl": "https://license.provider.example/widevine",
    "requestToken": "short-lived-session-token"
  }
}
```

The adapter enforces HTTPS and an explicit host allowlist for API, manifest and license URLs. It is a generic contract, not a prebuilt integration with a particular provider. Each provider must confirm its request/response schema, auth method, rights rules and DRM behavior before activation.
