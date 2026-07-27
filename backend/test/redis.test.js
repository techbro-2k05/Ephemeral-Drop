import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveRedisUrl } from '../src/redis.js';

describe('resolveRedisUrl', () => {
  it('prefers an explicit REDIS_URL when provided', () => {
    const env = {
      REDIS_URL: 'redis://example:6379',
      UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'token123',
    };

    assert.equal(resolveRedisUrl(env), 'redis://example:6379');
  });

  it('builds a Redis URL from Upstash REST settings', () => {
    const env = {
      UPSTASH_REDIS_REST_URL: 'https://giving-swift-87757.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'token123',
    };

    assert.equal(resolveRedisUrl(env), 'rediss://default:token123@giving-swift-87757.upstash.io:6379');
  });
});
