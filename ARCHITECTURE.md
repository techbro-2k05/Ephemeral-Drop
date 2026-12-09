# Architecture

Ephemeral Drop is a burn-after-read, time-gated secret-sharing application. A sender creates a drop, receives a shareable link, and the payload is removed after one reveal or TTL expiry.

## Components

```mermaid
flowchart LR
    Browser[React SPA] -->|REST API| Express[Express API]
    Express -->|ioredis| Redis[(Redis 7)]
```

| Component | Responsibility |
|---|---|
| React + Vite | Create-drop form, countdown/status view, and reveal UI |
| Express | Validation, rate limiting, HTTP routes, and health checks |
| Redis | Stores the serialized drop with TTL and performs atomic `GETDEL` |

## Runtime

Docker Compose runs Redis, the Node backend, and the Vite frontend:

- Redis: `redis:7-alpine`, with snapshots and append-only mode disabled
- Backend: Node.js 20 on port `3000`
- Frontend: Vite on port `5173`

The backend can also use a `REDIS_URL` or an Upstash-compatible URL. A local Redis restart removes all live drops because persistence is disabled.

## Data Flow

### Create

1. `POST /api/drops` validates the payload, delay, and TTL.
2. A 12-character nanoid is generated from 64 URL-safe symbols.
3. Redis stores `drop:<id>` as JSON under `ttlSeconds` using `SET ... EX ... NX`.
4. The API returns the ID, unlock time, and TTL. A collision retries the ID generation up to eight times.

### Status

`GET /api/drops/:id/status` reads the key without deleting it:

- `locked`: the unlock time has not arrived
- `available`: the unlock time has arrived
- `expired`: the key is missing, malformed, revealed, or expired

The frontend polls status roughly every 15 seconds.

### Reveal

`POST /api/drops/:id/reveal`:

1. Reads and validates the stored drop.
2. Rejects it while it is locked with `403`.
3. Uses Redis `GETDEL` to atomically remove and return it.
4. Returns `404` if another request won the race or the key has expired.

Only the request that receives the deleted value returns the payload.

```mermaid
stateDiagram-v2
    [*] --> Locked: delay > 0
    [*] --> Available: delay = 0
    Locked --> Available: unlock time reached
    Available --> Revealed: GETDEL succeeds
    Locked --> Expired: TTL reached
    Available --> Expired: TTL reached
    Revealed --> [*]
    Expired --> [*]
```

## Data Model

Each Redis key is `drop:<12-character-id>`. Its value is JSON:

```json
{
  "payload": "secret",
  "created_at": 1785160984000,
  "unlock_at": 1785160984000
}
```

No database or Redis key is retained after reveal or TTL expiry.

## Validation and Limits

- Payload: non-empty string, maximum 100 KB (UTF-8)
- Delay: `0`, `5`, `15`, `60`, or `180` minutes
- TTL: `1`, `6`, `12`, or `24` hours
- Delay must be shorter than TTL
- Unknown request fields are rejected
- Create and reveal requests are limited by IP using configurable window/max settings

## Security and Trade-offs

- Redis stores payloads as plaintext. Redis access exposes live payloads.
- Possession of an exact 12-character link ID provides access; there is no user authentication.
- Redis TTL handles expiry; Redis `GETDEL` handles the single-read requirement.
- Payload content is not logged. The JSON request log includes timestamp, method, path, status, latency, and an extracted drop ID.
- A single Redis instance is the availability and write bottleneck. No replication or HA is implemented.
- Client-side encryption is a future improvement. It would keep plaintext away from the server but require different link-handling UX.

## Stack

| Choice | Reason |
|---|---|
| React, Vite, Tailwind | Component-based SPA with a fast development and build workflow |
| Express | Small REST API with a minimal middleware pipeline |
| Redis + ioredis | TTL, atomic deletion, and a direct Node.js client |
| nanoid | Compact URL-safe IDs with collision retries |
| Docker Compose | Reproducible local Redis, API, and frontend setup |
| Node `node:test` | Built-in tests for TTL, locking, reveal, and races |

Related: [README](README.md) and [API_USECASE.md](API_USECASE.md).
