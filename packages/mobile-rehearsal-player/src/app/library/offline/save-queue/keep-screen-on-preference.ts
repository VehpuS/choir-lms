import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

export const KEEP_SCREEN_ON_STORAGE_KEY = 'offline-save:keep-screen-on';

type PreferenceStorage = Pick<typeof AsyncStorage, 'getItem' | 'setItem'>;
type Listener = () => void;

/**
 * Whether a running save keeps the screen on, remembered on this device. It
 * starts on: a phone that sleeps mid-save pauses it (an iPhone suspends a
 * web app soon after the screen locks).
 */
export const createKeepScreenOnPreference = (
  storage: PreferenceStorage = AsyncStorage,
) => {
  const listeners = new Set<Listener>();
  let value = true;
  let hasRestored = false;

  const publish = (next: boolean) => {
    value = next;
    listeners.forEach((listener) => {
      listener();
    });
  };

  return {
    get: () => value,
    set: (next: boolean) => {
      publish(next);
      storage.setItem(KEEP_SCREEN_ON_STORAGE_KEY, String(next)).catch(() => {
        // The choice still applies until the app closes.
      });
    },
    subscribe: (listener: Listener) => {
      listeners.add(listener);

      if (!hasRestored) {
        hasRestored = true;
        storage.getItem(KEEP_SCREEN_ON_STORAGE_KEY).then(
          (stored) => {
            if (stored !== null) {
              publish(stored !== 'false');
            }
          },
          () => undefined,
        );
      }

      return () => {
        listeners.delete(listener);
      };
    },
  };
};

export const keepScreenOnPreference = createKeepScreenOnPreference();

export const useKeepScreenOnWhileSaving = (): boolean =>
  useSyncExternalStore(
    keepScreenOnPreference.subscribe,
    keepScreenOnPreference.get,
    keepScreenOnPreference.get,
  );
