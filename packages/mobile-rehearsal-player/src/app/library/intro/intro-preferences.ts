import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

// The `Play intros` setting (track-lead-in Decision 2): on by default, and
// when off no item plays its intro, without editing any item.

type IntroStorage = Pick<typeof AsyncStorage, 'getItem' | 'setItem'>;

export type IntroPreferences = { playIntros: boolean };

export const DEFAULT_INTRO_PREFERENCES: IntroPreferences = { playIntros: true };

export const INTRO_SETTINGS_COPY = {
  body: 'An intro is the count-in, silence or starting note an item can have before it plays. Turning this off skips every intro without changing any item.',
  playIntrosLabel: 'Play intros',
  settingsSummary: 'Count-ins and starting notes before items',
  settingsTitle: 'Intros',
} as const;

export const PLAY_INTROS_STORAGE_KEY = 'choirlms.intros.playIntros';

/** Anything but a stored `false` keeps intros on. */
export const parseIntroPreferences = (
  storedPlayIntros: unknown,
): IntroPreferences => ({ playIntros: storedPlayIntros !== 'false' });

export const restoreIntroPreferences = async (
  storage: IntroStorage = AsyncStorage,
): Promise<IntroPreferences> => {
  try {
    return parseIntroPreferences(
      await storage.getItem(PLAY_INTROS_STORAGE_KEY),
    );
  } catch {
    return DEFAULT_INTRO_PREFERENCES;
  }
};

export const persistIntroPreferences = async (
  preferences: IntroPreferences,
  storage: IntroStorage = AsyncStorage,
): Promise<void> => {
  try {
    await storage.setItem(
      PLAY_INTROS_STORAGE_KEY,
      String(preferences.playIntros),
    );
  } catch {
    // The choice still applies for this session.
  }
};

// One device-wide store, read by Settings and by playback when an item starts.
let current: IntroPreferences = DEFAULT_INTRO_PREFERENCES;
let restoring: Promise<void> | null = null;
let hasChanged = false;
const listeners = new Set<() => void>();

const publish = (next: IntroPreferences) => {
  current = next;
  listeners.forEach((listener) => {
    listener();
  });
};

/**
 * Reads the stored choice once; a change made meanwhile wins. Resolves once
 * it has been read, so an item started straight after a reload goes by the
 * stored choice rather than the default.
 */
export const ensureIntroPreferencesRestored = (): Promise<void> => {
  restoring ??= restoreIntroPreferences().then((restored) => {
    if (!hasChanged) {
      publish(restored);
    }
  });

  return restoring;
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  void ensureIntroPreferencesRestored();

  return () => {
    listeners.delete(listener);
  };
};

export const getIntroPreferences = (): IntroPreferences => current;

export const setPlayIntros = (playIntros: boolean) => {
  hasChanged = true;
  publish({ ...current, playIntros });
  void persistIntroPreferences({ ...current });
};

export const useIntroPreferences = (): IntroPreferences => {
  return useSyncExternalStore(subscribe, getIntroPreferences);
};
