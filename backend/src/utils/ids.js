import { customAlphabet } from 'nanoid';

const DROP_ID_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-';
const DROP_ID_LENGTH = 12;

export const generateDropId = customAlphabet(DROP_ID_ALPHABET, DROP_ID_LENGTH);

export const DROP_ID_PATTERN = new RegExp(
  `^[${DROP_ID_ALPHABET.replace(/[-]/g, '\\-')}]{${DROP_ID_LENGTH}}$`
);

export async function createDropEntryWithUniqueId(
  redis,
  value,
  ttlSeconds,
  generateId = generateDropId,
  maxAttempts = 8
) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const id = generateId();
    const key = `drop:${id}`;
    const created = await redis.set(key, value, 'EX', ttlSeconds, 'NX');

    if (created === 'OK') {
      return { id, key };
    }
  }

  throw new Error('Unable to create a unique drop identifier after multiple attempts.');
}

export function isValidDropId(id) {
  return typeof id === 'string' && DROP_ID_PATTERN.test(id);
}
