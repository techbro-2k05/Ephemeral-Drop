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

async function createDrop(payload, opts = {}) {
  return api('/api/drops', {
    method: 'POST',
    body: JSON.stringify({ payload, ...opts }),
  });
}

describe('Drops API', { concurrency: false }, () => {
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

  it('GET /health returns ok when redis is connected', async () => {
    const { status, body } = await api('/health');
    assert.equal(status, 200);
    assert.equal(body.status, 'ok');
    assert.equal(body.redis, 'connected');
  });

  it('POST /api/drops creates a drop and returns 201', async () => {
    const { status, body } = await createDrop('secret-token-123');
    assert.equal(status, 201);
    assert.ok(body.id);
    assert.equal(body.id.length, 12);
    assert.ok(body.unlock_at);
    assert.ok(body.ttl_seconds);
    assert.equal(body.payload, undefined);
  });

  it('rejects empty payload', async () => {
    const { status, body } = await createDrop('   ');
    assert.equal(status, 400);
    assert.match(body.error, /Invalid or missing payload/);
  });

  it('rejects invalid delayMinutes', async () => {
    const { status, body } = await createDrop('test', { delayMinutes: 10 });
    assert.equal(status, 400);
    assert.match(body.error, /delayMinutes/);
  });

  it('rejects delayMinutes >= ttlHours', async () => {
    const { status, body } = await createDrop('test', { delayMinutes: 60, ttlHours: 1 });
    assert.equal(status, 400);
    assert.equal(body.error, 'delayMinutes must be shorter than ttlHours.');
  });

  it('rejects unrecognized fields', async () => {
    const { status, body } = await createDrop('test', { extraField: true });
    assert.equal(status, 400);
    assert.match(body.error, /Unrecognized field/);
  });

  it('GET /status returns locked for delayed drop', async () => {
    const { body: created } = await createDrop('locked-secret', { delayMinutes: 5, ttlHours: 6 });
    const { status, body } = await api(`/api/drops/${created.id}/status`);
    assert.equal(status, 200);
    assert.equal(body.status, 'locked');
    assert.equal(body.unlock_at, created.unlock_at);
    assert.equal(body.payload, undefined);
  });

  it('POST /reveal returns 403 for locked drop', async () => {
    const { body: created } = await createDrop('locked-secret', { delayMinutes: 5, ttlHours: 6 });
    const { status, body } = await api(`/api/drops/${created.id}/reveal`, { method: 'POST' });
    assert.equal(status, 403);
    assert.equal(body.error, 'Payload remains temporally locked.');
    assert.ok(body.unlock_at);
  });

  it('returns 400 for malformed id', async () => {
    const { status, body } = await api('/api/drops/!!!invalid!!!/status');
    assert.equal(status, 400);
    assert.equal(body.error, 'Invalid drop identifier.');
  });

  it('TTL is set correctly in Redis', async () => {
    const { body: created } = await createDrop('ttl-test', { ttlHours: 24 });
    const ttl = await redis.ttl(`drop:${created.id}`);
    assert.ok(ttl > 86300 && ttl <= 86400);
  });
});
