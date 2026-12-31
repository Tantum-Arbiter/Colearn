# Gateway Service

This application is a monolithic service that serves as a gateway to various backend services. It is built using Spring Boot and is designed to handle HTTP requests, route them to the appropriate backend services, and return the responses to the clients.

It handles:
- User authentication and authorization
- Request routing to backend services / CMS
- Response aggregation and formatting
- Error handling and logging
- Rate limiting and throttling

# Local Development

### Reaching GCP via Postman requires a bearer token
Run:
```
gcloud auth print-identity-token \
  --audiences=https://gateway-service-jludng4t5a-ew.a.run.app \
  --impersonate-service-account=svc-deploy-functional@apt-icon-472307-b7.iam.gserviceaccount.com
```

---

# APIs

Every path below is taken from a controller in `src/main/java/com/app/controller/`. CORS is
configured only in `SecurityConfig`.

## Common headers

Every `/api/**` call that carries a token must also carry the three client headers; a call
without them is refused with `400 GTW-101` (`RequestValidationFilter`). The one exception is
`POST /api/analytics/events`, which sends no device id.

| Header | Required | Value |
|-|-|-|
| `Authorization` | on `/api/**` | `Bearer <access token>` |
| `X-Client-Platform` | on `/api/**` | `ios`, `android` or `web` |
| `X-Client-Version` | on `/api/**` | semantic version, e.g. `1.4.0` |
| `X-Device-ID` | on `/api/**` (not analytics) | the app's device id |
| `Content-Type` | with a body | `application/json` |

---

## Sign-in — `/auth/**` (no token)

| Method and path | Body | Answer |
|-|-|-|
| `GET /auth/status` | — | `{ status: "available", service: "auth" }` |
| `POST /auth/google` | `{ idToken, clientId?, nonce?, deviceInfo?, userInfo? }` | `AuthResponse` |
| `POST /auth/apple` | `{ idToken, authorizationCode?, clientId?, nonce?, deviceInfo?, userInfo? }` | `AuthResponse` |
| `POST /auth/firebase` | Firebase ID token (test and emulator builds) | `AuthResponse` |
| `POST /auth/refresh` | `{ refreshToken }` | `{ success, tokens }` |
| `POST /auth/revoke` | `{ refreshToken }` | `{ success, message }` |

`AuthResponse` is `{ success, message, user: { id, provider, providerId, createdAt, updatedAt },
tokens: { accessToken, refreshToken, expiresAt, tokenType, scope } }`.

---

## The family's data — `/api/**`

### Child document (Phase C)

| Method and path | Answer |
|-|-|
| `GET /api/children` | `{ children: [ChildDocument] }`. With none saved yet, one unsaved child seeded from the older profile. |
| `GET /api/children/{childId}` | `ChildDocument`, or `404` |
| `PUT /api/children/{childId}` | Body: `ChildDocument` with the `version` last read. `200` with the saved document (version + 1); `409 GTW-414` with `details.current` when another device wrote first; `409 GTW-415` past 10 children. |

`ChildDocument` (`dto/ChildDocument.java`): `childId, version, nickname, avatarType, avatarId,
ageBucket (1-2 | 2-4 | 4-6; older apps still send 0-2 for 1-2, which is accepted and kept as sent), language, textSizeScale, favorites { stories, activities, songs },
storyProgress { storyId: { pageIndex, totalPages, finishedCount } }, finishedStoryIds,
challengeCounts, achievements, settings { screenTimeEnabled, smartRemindersEnabled,
customReminders[] }`. No server times are returned. The app's merge rules are in
`grow-with-freya/services/child-document.ts`.

### Consent, export and deletion

| Method and path | Answer |
|-|-|
| `POST /api/consents` | Body `{ policyVersion, scope: core, acceptedAt?, appVersion? }` → `201` |
| `GET /api/account/export` | Account, older profile, children, consents, subscription, `downloadedStories` |
| `DELETE /api/account` | Deletes profile, children, consents, downloads, sessions and the user, first copying each consent to `consent_log` (policy version, times, a SHA-256 of the sign-in identity; removed after 3 years by Firestore TTL, `CONSENT_LOG_RETENTION_DAYS`); stops before the user is deleted if any step fails (`500 GTW-412`); `409 GTW-413` while a deletion is running |

### Profile (deprecated)

`GET`, `POST`, `DELETE /api/profile` (`ProfileController`) remain only until the build that uses
the child document is on TestFlight (PHASE-8 C2); the current app no longer calls them.

---

## Stories — `/api/stories/**`

| Method and path | Answer |
|-|-|
| `GET /api/stories` | Available stories |
| `GET /api/stories/{storyId}` | One story |
| `GET /api/stories/category/{category}` | Stories in a category |
| `GET /api/stories/version` | `{ id, version, assetVersion, lastUpdated, storyChecksums, totalStories }` |
| `POST /api/stories/delta` | See below |
| `GET /api/stories/{storyId}/download` | The full story, and the device is recorded as holding it. The subscription comes from the saved snapshot, verified with RevenueCat only at lifecycle boundaries. With `ENTITLEMENTS_ENFORCE=true`: `403 GTW-416` for a paid story without a subscription, `403 GTW-417` past the plan's limit (free 2, basic 50, premium 125 stories). `404` unknown, `403 GTW-100` withdrawn. |
| `DELETE /api/stories/{storyId}/download` | The device no longer holds the story → `204` |

**Delta sync.** Body: `{ clientVersion, storyChecksums: { id: checksum }, achievementChecksums: { id: checksum } }`
(each at most 500 entries). Answer: `{ serverVersion, assetVersion, stories, deletedStoryIds,
storyChecksums, totalStories, updatedCount, lastUpdated, catalog, achievementDefinitions,
deletedAchievementIds }`. Stories are sent only when the client is behind; the catalogue (with
signed thumbnails) and changed badge definitions are sent on every call. Story checksums are the
shared canonical-JSON SHA-256 (`StoryChecksums`, `scripts/lib/story-checksum.js`).

## Assets — `/api/assets/**`

| Method and path | Answer |
|-|-|
| `GET /api/assets/version` | Asset version and checksums |
| `POST /api/assets/batch-urls` | Body `{ paths: [...] }` (at most 100) → `{ urls: [{ path, signedUrl, expiresAt }], failed }` |

## Analytics

`POST /api/analytics/events` — `{ sessionId, platform, appVersion, locale, events: [{ event,
properties }] }`. Turned into anonymous counters; nothing is stored per user.

---

## Subscriptions — `POST /api/entitlements/refresh`

The app calls it after a purchase, restore or tier change, and before showing the paywall when a
download is refused. The gateway asks RevenueCat itself (nothing in the request is trusted),
saves the answer in `users/{uid}.entitlement`, and answers `{ tier: free | basic | premium,
source }`, `source` being `revenuecat`, `cache` (checked within the last 10 s), `stale_cache` or
`unverified` (RevenueCat could not answer). How downloads use the saved answer:
PHASE-8-BACKEND-ALIGNMENT.md §7; what to do when it goes wrong: `RUNBOOK-ENTITLEMENTS.md`.

## Configuration

| Variable | Effect |
|-|-|
| `JWT_SECRET` (or `APP_JWT_SECRET`) | Signs the gateway's own access and refresh tokens. Required: the gateway refuses to start with no secret, a secret under 32 characters, or the placeholder that once shipped in `JwtConfig`. Only the `test` profile carries a built-in value, for local and CI test stacks |
| `REVENUECAT_SECRET_API_KEY` | RevenueCat v1 secret key (`sk_…`); without it every lookup counts as unavailable |
| `REVENUECAT_API_URL` | `https://api.revenuecat.com` (WireMock in the functional tests) |
| `REVENUECAT_ACCEPT_SANDBOX` | `true` (default) while the app is TestFlight-only |
| `ENTITLEMENTS_ENFORCE` | `false` (default): `/download` only logs what it would refuse |
| `ENTITLEMENTS_CACHE_EPOCH` | ISO instant: saved subscription answers checked before it are ignored (recovery lever) |

---

## Private and monitoring

`/private/**`, `/actuator/**` and `/health/**` are open only when one of the profiles `test`, `dev`
or `gcp-dev` is active, matched by exact name, and never when `prod` is active or no profile is
(`SecurityConfig.allowsPrivateEndpoints`). `/private/**` holds the test-support endpoints used by
the functional tests (`/private/reset`, `/private/seed/story`, `/private/rebuild-content-version`,
`/private/test/create-session`, …). `/auth/refresh` verifies that a presented refresh token is one
the gateway signed, unexpired and of the refresh type before any session is looked up, so a planted
session cannot be redeemed with a made-up token. Only the sessions of the token's own user are then
compared, and every refresh token is unique, so two sign-ins in the same second stay apart.

`/private/delete/story/{id}` removes the story document only; `/private/rebuild-content-version` is what
takes it out of the content version and reports it. A URL the server refuses as malformed answers `400`.

With the `test` profile active (local Docker Compose, the functional-test stack, CI) the provider token
checks are stubbed: `JwtConfig` signs in exactly the tokens the functional tests send — `valid-google-…`,
`mock-id-token-<digits>`, `valid-apple-…`, `firebase-id-token` / `test-firebase-id-token` — and refuses
every other string, so garbage and injection payloads get the same `401` there as anywhere else. The
gateway refuses to start when `test` is active beside `prod` or `gcp-dev`.

## Error Response Format

All error responses follow this structure:
```json
{
  "success": false,
  "errorCode": "GTW-XXX",
  "error": "Short error type",
  "message": "Detailed human-readable message",
  "path": "/api/endpoint",
  "timestamp": "2026-01-18T12:30:00.000Z",
  "requestId": "uuid",
  "details": { "field": "value" }
}
```

## Error Codes Reference

Error codes follow the format `GTW-XXX` where the number range indicates the category:

### Authentication & Authorization (GTW-001 to GTW-099)
| Code | HTTP | Description |
|------|------|-------------|
| `GTW-001` | 401 | Authentication failed |
| `GTW-002` | 401 | Invalid or expired token |
| `GTW-003` | 401 | Invalid Google ID token |
| `GTW-004` | 401 | Invalid Apple ID token |
| `GTW-005` | 401 | Token has expired |
| `GTW-006` | 401 | Invalid or expired refresh token |
| `GTW-007` | 401 | Unauthorized access to resource |
| `GTW-008` | 401 | Insufficient permissions |

### Validation & Request Errors (GTW-100 to GTW-199)
| Code | HTTP | Description |
|------|------|-------------|
| `GTW-100` | 400 | Invalid request format |
| `GTW-101` | 400 | Required field is missing |
| `GTW-102` | 400 | Request body is invalid |
| `GTW-103` | 400 | Invalid parameter value |
| `GTW-105` | 415 | Unsupported media type |
| `GTW-106` | 400 | Malformed JSON in request body |
| `GTW-109` | 400 | Field validation failed |
| `GTW-113` | 400 | Invalid nickname |
| `GTW-114` | 400 | Invalid avatar type |

### Downstream Service Errors (GTW-200 to GTW-299)
| Code | HTTP | Description |
|------|------|-------------|
| `GTW-200` | 502 | Downstream service error |
| `GTW-201` | 502 | Firebase service unavailable |
| `GTW-204` | 504 | Downstream service timeout |
| `GTW-209` | 503 | Circuit breaker is open |

### Rate Limiting & Security (GTW-300 to GTW-399)
| Code | HTTP | Description |
|------|------|-------------|
| `GTW-300` | 429 | Rate limit exceeded |
| `GTW-301` | 429 | Too many requests |

### User Management Errors (GTW-400 to GTW-499)
| Code | HTTP | Description |
|------|------|-------------|
| `GTW-400` | 404 | User not found |
| `GTW-402` | 500 | Failed to update profile |
| `GTW-411` | 404 | User profile not found |
| `GTW-412` | 500 | Account deletion failed |
| `GTW-413` | 409 | Account deletion already in progress |
| `GTW-414` | 409 | The child has changed on another device |
| `GTW-415` | 409 | No more children can be added |
| `GTW-416` | 403 | This story needs a subscription |
| `GTW-417` | 403 | The plan's story limit is reached |

### System Errors (GTW-500 to GTW-599)
| Code | HTTP | Description |
|------|------|-------------|
| `GTW-500` | 500 | Internal server error |
| `GTW-501` | 500 | Database operation failed |
| `GTW-503` | 503 | Service temporarily unavailable |
| `GTW-504` | 504 | Request timeout |
| `GTW-506` | 503 | System is in maintenance mode |