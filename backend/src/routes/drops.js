import { Router } from 'express';
import { getRedis, isRedisConnected } from '../redis.js';
import { validateCreateDropRequest } from '../validators/dropValidator.js';
import { createDropEntryWithUniqueId, isValidDropId } from '../utils/ids.js';
import { createDropLimiter, revealDropLimiter } from '../middleware/rateLimiter.js';
import { requireRedis } from '../middleware/errorHandler.js';

const router = Router();

function parseDropData(raw) {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    if (
      typeof data.payload !== 'string' ||
      typeof data.created_at !== 'number' ||
      typeof data.unlock_at !== 'number'
    ) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

router.post('/', createDropLimiter, requireRedis, async (req, res, next) => {
  try {
    const validation = validateCreateDropRequest(req.body);
    if (validation.error) {
      return res.status(400).json({ error: validation.error });
    }

    const stored = JSON.stringify({
      payload: validation.payload,
      created_at: validation.createdAt,
      unlock_at: validation.unlockAt,
    });

    const redis = getRedis();
    const { id } = await createDropEntryWithUniqueId(redis, stored, validation.ttlSeconds);

    res.status(201).json({
      id,
      unlock_at: validation.unlockAt,
      ttl_seconds: validation.ttlSeconds,
    });
  } catch (err) {
    if (!isRedisConnected()) {
      return res.status(503).json({ error: 'Storage backend unavailable.' });
    }
    next(err);
  }
});

router.get('/:id/status', requireRedis, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidDropId(id)) {
      return res.status(400).json({ error: 'Invalid drop identifier.' });
    }

    const redis = getRedis();
    const raw = await redis.get(`drop:${id}`);

    if (!raw) {
      return res.status(404).json({ status: 'expired' });
    }

    const data = parseDropData(raw);
    if (!data) {
      return res.status(404).json({ status: 'expired' });
    }

    const now = Date.now();
    if (now < data.unlock_at) {
      return res.status(200).json({ status: 'locked', unlock_at: data.unlock_at });
    }

    return res.status(200).json({ status: 'available' });
  } catch (err) {
    if (!isRedisConnected()) {
      return res.status(503).json({ error: 'Storage backend unavailable.' });
    }
    next(err);
  }
});

router.post('/:id/reveal', revealDropLimiter, requireRedis, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidDropId(id)) {
      return res.status(400).json({ error: 'Invalid drop identifier.' });
    }

    const redis = getRedis();
    const key = `drop:${id}`;

    const peekRaw = await redis.get(key);
    if (!peekRaw) {
      return res.status(404).json({ error: 'Payload not found or expired.' });
    }

    const peekData = parseDropData(peekRaw);
    if (!peekData) {
      return res.status(404).json({ error: 'Payload not found or expired.' });
    }

    const now = Date.now();
    if (now < peekData.unlock_at) {
      return res.status(403).json({
        error: 'Payload remains temporally locked.',
        unlock_at: peekData.unlock_at,
      });
    }

    const deletedRaw = await redis.getdel(key);
    if (!deletedRaw) {
      return res.status(404).json({ error: 'Payload not found or expired.' });
    }

    const data = parseDropData(deletedRaw);
    if (!data) {
      return res.status(404).json({ error: 'Payload not found or expired.' });
    }

    return res.status(200).json({ payload: data.payload });
  } catch (err) {
    if (!isRedisConnected()) {
      return res.status(503).json({ error: 'Storage backend unavailable.' });
    }
    next(err);
  }
});

export default router;
