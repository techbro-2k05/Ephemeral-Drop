# Ephemeral Drop

## Ownership & Attribution

**Project Name:** Ephemeral Drop  
**Author / Inventor:** Sairaj  
**Organization / Assignee (if applicable):** —  
**Role / Title:** Developer  
**Contact:** —  
**Date of Original Conception:** 2026-07-27  
**Date of First Working Implementation:** 2026-07-27  
**Repository / Version Control Origin:** —  
**Copyright Notice:** © 2026 Sairaj. All rights reserved.  
**License:** MIT

### Provenance Notes

- This document (PRD v2.0) and the accompanying implementation were authored as an original work product beginning 2026-07-27. Prior version (PRD v1.0) was an internal draft specification.
- Any third-party dependencies (React, Express, Redis, ioredis, nanoid, Tailwind CSS) are used under their respective open-source licenses and do not form part of any proprietary claim over this system's architecture or novel mechanisms.
- If pursuing a patent, the elements most likely to constitute novel/non-obvious subject matter (to be assessed by counsel) are the specific combination of: time-delayed unlock gating + atomic single-read destruction + TTL-bounded in-memory-only persistence, as distinct from prior art such as standard self-destructing-message tools that lack the delayed-unlock component.

---

Time-released, self-destructing payload distribution. Share a secret once — after one read or TTL expiry, it is permanently gone.

## Architecture

```
React (Vite)  →  Express API  →  Redis (in-memory, no persistence)
```

- **Single-read enforcement:** atomic `GETDEL` on reveal — concurrent requests race safely
- **Time gating:** payloads locked until `delayMinutes` elapses
- **TTL expiry:** Redis `EX` on every write; no cron jobs needed
- **Collision protection:** new drops are created with Redis `SET ... NX` and a tiny retry loop so a generated ID cannot overwrite an existing drop by accident
- **Zero persistence:** Redis runs with `--save "" --appendonly no`

## Quick Start

### Prerequisites

- Docker & Docker Compose, **or**
- Node.js 20+, Redis 6.2+

### Docker (recommended)

```bash
cp backend/.env.example backend/.env
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3000
- Health: http://localhost:3000/health

### Local Development

```bash
# Terminal 1 — Redis
docker run -d -p 6379:6379 redis:7-alpine redis-server --save "" --appendonly no

# Terminal 2 — Backend
cd backend
cp .env.example .env
npm install
npm run dev

# Terminal 3 — Frontend
cd frontend
npm install
npm run dev
```

## API Reference

### `POST /api/drops`

Create a drop.

```json
{
  "payload": "your-secret-here",
  "delayMinutes": 0,
  "ttlHours": 24
}
```

| Field | Default | Allowed values |
|---|---|---|
| `delayMinutes` | `0` | `0, 5, 15, 60, 180` |
| `ttlHours` | `24` | `1, 6, 12, 24` |

Response `201`:

```json
{ "id": "V1StGXR8_Z5j", "unlock_at": 1785160984000, "ttl_seconds": 86400 }
```

### `GET /api/drops/:id/status`

Side-effect-free status check. Returns `locked`, `available`, or `expired`.

### `POST /api/drops/:id/reveal`

Atomically reads and destroys the payload. Returns `403` if still locked.

### `GET /health`

Returns Redis connectivity status.

## Configuration

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | API port |
| `REDIS_URL` | `redis://localhost:6379` | Redis connection string |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed origin(s), comma-separated in production |
| `RATE_LIMIT_MAX` | `30` | Max requests per window per IP |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limit window (ms) |

## Testing

With the backend running:

```bash
cd backend
npm test
```

Tests cover TTL verification, lock gating, single-read enforcement, and concurrent reveal races.

## Design Decisions (Open Questions)

| Question | Decision | Rationale |
|---|---|---|
| Fixed enums vs freeform delay/TTL? | **Fixed enums** | PRD-specified; simpler validation, predictable UX, prevents abuse via extreme values |
| Client-side encryption? | **Deferred to v2** | PRD recommends URL-fragment key model; adds significant UX complexity for MVP |
| Production CORS origins? | **Configurable via `CORS_ORIGIN`** | Comma-separated allowlist in production; single origin in dev |
| Daily drops-per-IP quota? | **Not implemented** | 30 req/min rate limit on create + reveal is sufficient for MVP |
| License? | **MIT** | Standard permissive OSS license; change before public release if patent strategy requires it |

## Security Notes

- Payloads are stored as **plaintext in Redis** — anyone with Redis access can read live payloads
- No authentication: link possession = access (similar to signed URLs)
- Payload content is never logged — only metadata (id, status, latency)
- Recommended v2 enhancement: client-side encryption with key in URL fragment (`#key=...`)

## License

MIT — see [LICENSE](LICENSE).
