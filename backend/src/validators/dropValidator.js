const ALLOWED_DELAY_MINUTES = [0, 5, 15, 60, 180];
const ALLOWED_TTL_HOURS = [1, 6, 12, 24];
const MAX_PAYLOAD_BYTES = 102400;

const ALLOWED_FIELDS = new Set(['payload', 'delayMinutes', 'ttlHours']);

export function validateCreateDropRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid or missing payload content.' };
  }

  const extraFields = Object.keys(body).filter((key) => !ALLOWED_FIELDS.has(key));
  if (extraFields.length > 0) {
    return { error: `Unrecognized field(s): ${extraFields.join(', ')}.` };
  }

  const { payload, delayMinutes = 0, ttlHours = 24 } = body;

  if (typeof payload !== 'string' || payload.trim().length === 0) {
    return { error: 'Invalid or missing payload content.' };
  }

  const payloadBytes = Buffer.byteLength(payload, 'utf8');
  if (payloadBytes > MAX_PAYLOAD_BYTES) {
    return { error: 'Payload exceeds maximum size of 100KB.' };
  }

  if (!Number.isInteger(delayMinutes) || !ALLOWED_DELAY_MINUTES.includes(delayMinutes)) {
    return {
      error: `Invalid delayMinutes. Must be one of: ${ALLOWED_DELAY_MINUTES.join(', ')}.`,
    };
  }

  if (!Number.isInteger(ttlHours) || !ALLOWED_TTL_HOURS.includes(ttlHours)) {
    return {
      error: `Invalid ttlHours. Must be one of: ${ALLOWED_TTL_HOURS.join(', ')}.`,
    };
  }

  const delaySeconds = delayMinutes * 60;
  const ttlSeconds = Math.max(ttlHours * 3600, 60);

  if (delaySeconds >= ttlSeconds) {
    return { error: 'delayMinutes must be shorter than ttlHours.' };
  }

  return {
    payload,
    delayMinutes,
    ttlHours,
    ttlSeconds,
    unlockAt: Date.now() + delayMinutes * 60000,
    createdAt: Date.now(),
  };
}

export { ALLOWED_DELAY_MINUTES, ALLOWED_TTL_HOURS, MAX_PAYLOAD_BYTES };
