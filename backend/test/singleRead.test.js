import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import Redis from 'ioredis';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';

let redis;

async function api(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

describe('Single-read enforcement', { concurrency: false }, () => {
  before(async () => {
    redis = new Redis(REDIS_URL);
    await redis.ping();
  });

  after(async () => {
    const keys = await redis.keys('drop:*');
    if (keys.length) await redis.del(...keys);
    await redis.quit();
  });

  beforeEach(async () => {
    const keys = await redis.keys('drop:*');
    if (keys.length) await redis.del(...keys);
  });

  it('allows exactly one successful reveal', async () => {
    const secret = 'one-time-secret-' + Date.now();
    const { body: created } = await api('/api/drops', {
      method: 'POST',
      body: JSON.stringify({ payload: secret, delayMinutes: 0, ttlHours: 24 }),
    });

    const first = await api(`/api/drops/${created.id}/reveal`, { method: 'POST' });
    assert.equal(first.status, 200);
    assert.equal(first.body.payload, secret);

    const second = await api(`/api/drops/${created.id}/reveal`, { method: 'POST' });
    assert.equal(second.status, 404);
    assert.equal(second.body.error, 'Payload not found or expired.');

    const status = await api(`/api/drops/${created.id}/status`);
    assert.equal(status.status, 404);
    assert.equal(status.body.status, 'expired');
  });

  it('concurrent reveals: exactly one succeeds', async () => {
    const secret = 'concurrent-secret-' + Date.now();
    const { body: created } = await api('/api/drops', {
      method: 'POST',
      body: JSON.stringify({ payload: secret, delayMinutes: 0, ttlHours: 24 }),
    });

    const results = await Promise.all([
      api(`/api/drops/${created.id}/reveal`, { method: 'POST' }),
      api(`/api/drops/${created.id}/reveal`, { method: 'POST' }),
    ]);

    const successes = results.filter((r) => r.status === 200);
    const failures = results.filter((r) => r.status === 404);

    assert.equal(successes.length, 1);
    assert.equal(failures.length, 1);
    assert.equal(successes[0].body.payload, secret);
  });
});
