import { savedTrackAudioCache } from '../utils/saved-track-audio-cache';
import { audioCacheBudgetStore } from './audio-cache-budget';
import { audioStore } from './audio-store';
import { createPersistentAudioCache } from './persistent-audio-cache';

export type { PersistentAudioCache } from './persistent-audio-cache';

export const persistentAudioCache = createPersistentAudioCache({
  budgetBytes: audioCacheBudgetStore.get,
  store: audioStore,
});

/**
 * Lowering the cache size evicts at once, from the persisted files and the
 * in-memory copies, so the stored total never stays above the chosen size.
 */
audioCacheBudgetStore.subscribe(() => {
  savedTrackAudioCache.enforceBudget();
  void persistentAudioCache.enforceBudget();
});

// An interrupted save can leave a file half written (its entry without its
// bytes, or the other way round). It is checked once at launch, before any
// keep, so a broken file is removed rather than showing as kept and never
// playing; a kept track it removes is kept again (use-offline-request-handler).
export const launchCacheRepair = persistentAudioCache.repair();

// The saved size applies from startup; an already-stored cache is trimmed to it.
void audioCacheBudgetStore.restore();
