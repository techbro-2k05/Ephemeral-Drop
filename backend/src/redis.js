import Redis from 'ioredis';

let redis = null;
let connected = false;

export function resolveRedisUrl(env = process.env) {
  if (env.REDIS_URL) {
    return env.REDIS_URL;
  }

  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    const url = new URL(env.UPSTASH_REDIS_REST_URL);
    const host = url.host;
    return `rediss://default:${env.UPSTASH_REDIS_REST_TOKEN}@${host}:6379`;
  }

  return 'redis://localhost:6379';
}

export function createRedisClient() {
  const url = resolveRedisUrl();

  redis = new Redis(url, {
    maxRetriesPerRequest: 1,
    connectTimeout: 2000,
    lazyConnect: true,
  });

  redis.on('connect', () => {
    connected = true;
  });

  redis.on('ready', () => {
    connected = true;
  });

  redis.on('error', () => {
    connected = false;
  });

  redis.on('close', () => {
    connected = false;
  });

  return redis;
}

export function getRedis() {
  if (!redis) {
    throw new Error('Redis client not initialized');
  }
  return redis;
}

export function isRedisConnected() {
  return connected && redis?.status === 'ready';
}

export async function connectRedis() {
  if (!redis) {
    createRedisClient();
  }
  await redis.connect();
}

export async function pingRedis() {
  try {
    const result = await Promise.race([
      getRedis().ping(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Redis ping timeout')), 2000)
      ),
    ]);
    return result === 'PONG';
  } catch {
    return false;
  }
}

export async function closeRedis() {
  if (redis) {
    await redis.quit();
    redis = null;
    connected = false;
  }
}
