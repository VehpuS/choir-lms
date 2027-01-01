import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import {
  DEFAULT_MARKS_PREFERENCES,
  parseMarksPreferences,
  type MarksPreferences,
} from './marks-preferences';

type Storage = Pick<typeof AsyncStorage, 'getItem' | 'setItem'>;

export const MARKS_PREFERENCES_KEY = 'choirlms.sheet-music.marks';

export const restoreMarksPreferences = async (
  storage: Storage = AsyncStorage,
): Promise<MarksPreferences> => {
  try {
    const stored = await storage.getItem(MARKS_PREFERENCES_KEY);

    return parseMarksPreferences(stored === null ? null : JSON.parse(stored));
  } catch {
    return DEFAULT_MARKS_PREFERENCES;
  }
};

const persist = async (preferences: MarksPreferences) => {
  try {
    await AsyncStorage.setItem(
      MARKS_PREFERENCES_KEY,
      JSON.stringify(preferences),
    );
  } catch {
    // The choice still applies for this session.
  }
};

// One device-wide copy (same pattern as the My parts preferences).
let current = DEFAULT_MARKS_PREFERENCES;
let hasRestored = false;
let hasChangedBeforeRestore = false;
const listeners = new Set<() => void>();

const publish = (next: MarksPreferences) => {
  current = next;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  if (!hasRestored) {
    hasRestored = true;
    void restoreMarksPreferences().then((restored) => {
      // A change made while the read was pending must not be overwritten by it.
      if (!hasChangedBeforeRestore) {
        publish(restored);
      }
    });
  }

  return () => {
    listeners.delete(listener);
  };
};

export const updateMarksPreferences = (
  change: (preferences: MarksPreferences) => MarksPreferences,
) => {
  hasChangedBeforeRestore = true;
  publish(change(current));
  void persist(current);
};

export const useMarksPreferences = (): MarksPreferences =>
  useSyncExternalStore(subscribe, () => current);
