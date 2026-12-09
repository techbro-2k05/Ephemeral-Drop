# API Use and Design

Ephemeral Drop provides a small REST API for burn-after-read, time-gated secret sharing.

## Ownership

**Project:** Ephemeral Drop (drop-safe)  
**Author:** Sairaj Chavan

This implementation is original work by Sairaj Chavan, beginning 2026-07-27. Third-party packages remain governed by their respective licenses.

## API

All endpoints use JSON.

### Create a drop

`POST /api/drops`

```json
{
  "payload": "your-secret-here",
  "delayMinutes": 0,
  "ttlHours": 24
}
```

| Field | Default | Allowed values |
|---|---|---|
| `payload` | required | Non-empty string, maximum 100 KB |
| `delayMinutes` | `0` | `0`, `5`, `15`, `60`, `180` |
| `ttlHours` | `24` | `1`, `6`, `12`, `24` |

The delay must be shorter than the TTL.

Response `201`:

```json
{
  "id": "V1StGXR8_Z5j",
  "unlock_at": 1785160984000,
  "ttl_seconds": 86400
}
```

The caller builds the shareable link as `/<id>`. Unknown fields return `400`.

### Check status

`GET /api/drops/:id/status`

This operation does not consume the payload.

| Status | Response |
|---|---|
| Locked | `200 { "status": "locked", "unlock_at": ... }` |
| Available | `200 { "status": "available" }` |
| Missing, malformed, revealed, or expired | `404 { "status": "expired" }` |
| Malformed ID | `400 { "error": "Invalid drop identifier." }` |

### Reveal a drop

`POST /api/drops/:id/reveal`

This atomically removes the Redis key and returns the payload.

| Result | Response |
|---|---|
| Revealed | `200 { "payload": "..." }` |
| Temporally locked | `403 { "error": "Payload remains temporally locked.", "unlock_at": ... }` |
| Missing or expired | `404 { "error": "Payload not found or expired." }` |
| Malformed ID | `400 { "error": "Invalid drop identifier." }` |

Concurrent reveal requests are safe: only the request that wins Redis `GETDEL` receives the payload.

### Health

`GET /health`

Returns `200` with Redis connected status, or `503` when Redis is unavailable.

## Design Choices

| Choice | Rationale |
|---|---|
| Fixed delay and TTL values | Keeps validation predictable and limits extreme resource usage |
| Redis `EX` TTL | Expires drops without a scheduler or cleanup job |
| Redis `GETDEL` | Makes reveal-and-delete atomic across concurrent requests |
| `SET ... NX` plus retries | Avoids overwriting an existing ID |
| 12-character nanoid IDs | Compact, URL-safe links; approximately 64^12 possible IDs |
| No authentication | Link possession is the access mechanism, reducing user friction |
| IP rate limits | Reduces spam and ID-scanning traffic |
| In-memory Redis | Avoids disk artifacts during normal operation |

Defaults are 30 requests per IP per 60-second window for each create and reveal limiter. Both values are configurable.

## API Security

- Payloads are stored as plaintext in Redis.
- Link IDs are not encryption keys and should be sent only through a secure channel.
- Payload content is never logged.
- Malformed IDs are rejected before Redis access.
- Redis failure returns `503`; API operations do not silently fall back to another store.

## Out of Scope

- Long-term archival storage
- Multiple readers or recipients
- End-to-end encryption
- User accounts or per-user authorization
- Read or delivery audit history

Related: [README](README.md) and [ARCHITECTURE.md](ARCHITECTURE.md).
