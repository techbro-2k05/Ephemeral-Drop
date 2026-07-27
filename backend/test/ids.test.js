import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDropEntryWithUniqueId } from '../src/utils/ids.js';

describe('createDropEntryWithUniqueId', () => {
  it('returns the first available id when the key is created', async () => {
    const redis = {
      set: async () => 'OK',
    };

    const result = await createDropEntryWithUniqueId(redis, 'payload', 60, () => 'abc123');

    assert.deepEqual(result, { id: 'abc123', key: 'drop:abc123' });
  });

  it('retries when the generated id already exists', async () => {
    let attempts = 0;
    const redis = {
      set: async () => {
        attempts += 1;
        return attempts === 1 ? null : 'OK';
      },
    };

    const result = await createDropEntryWithUniqueId(redis, 'payload', 60, () => `id-${attempts}`);

    assert.deepEqual(result, { id: 'id-1', key: 'drop:id-1' });
    assert.equal(attempts, 2);
  });
});
