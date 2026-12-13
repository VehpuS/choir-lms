import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_INTRO_PREFERENCES,
  parseIntroPreferences,
  persistIntroPreferences,
  PLAY_INTROS_STORAGE_KEY,
  restoreIntroPreferences,
} from './intro-preferences.js';

const memoryStorage = (initial: Record<string, string> = {}) => {
  const values = { ...initial };

  return {
    values,
    getItem: async (key: string) => values[key] ?? null,
    setItem: async (key: string, value: string) => {
      values[key] = value;
    },
  };
};

describe('intro preferences', () => {
  it('plays intros when nothing is stored', async () => {
    assert.deepEqual(
      await restoreIntroPreferences(memoryStorage()),
      DEFAULT_INTRO_PREFERENCES,
    );
    assert.equal(DEFAULT_INTRO_PREFERENCES.playIntros, true);
  });

  it('turns intros off only for a stored false', () => {
    assert.equal(parseIntroPreferences('false').playIntros, false);
    assert.equal(parseIntroPreferences('true').playIntros, true);
    assert.equal(parseIntroPreferences('maybe').playIntros, true);
    assert.equal(parseIntroPreferences(null).playIntros, true);
  });

  it('keeps the choice across a restart', async () => {
    const storage = memoryStorage();

    await persistIntroPreferences({ playIntros: false }, storage);

    assert.equal(storage.values[PLAY_INTROS_STORAGE_KEY], 'false');
    assert.equal((await restoreIntroPreferences(storage)).playIntros, false);
  });

  it('plays intros when storage cannot be read', async () => {
    const broken = {
      getItem: async () => {
        throw new Error('unavailable');
      },
      setItem: async () => undefined,
    };

    assert.equal((await restoreIntroPreferences(broken)).playIntros, true);
  });
});
