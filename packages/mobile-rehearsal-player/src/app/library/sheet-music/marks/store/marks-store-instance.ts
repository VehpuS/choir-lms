import type {
  SheetMusicLocation,
  SheetMusicMark,
} from '@org/audio-library-models';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { createMarksBackend } from './marks-backend';
import type { MarksBackend } from './marks-backend-types';
import { createMarksStore, type MarksStore } from './marks-store';
import { createMemoryMarksBackend } from './memory-marks-backend';

let instance: MarksStore | null = null;
let backend: MarksBackend | null | undefined;

const getBackend = (): MarksBackend | null => {
  backend = backend === undefined ? createMarksBackend() : backend;

  return backend;
};

/** False where marks would last only until the app closes, as in the native app. */
export const marksStorageSupported = (): boolean => getBackend() !== null;

/** The app's one store of marks. */
export const getMarksStore = (): MarksStore => {
  instance ??= createMarksStore(getBackend() ?? createMemoryMarksBackend());

  return instance;
};

const NO_MARKS: readonly SheetMusicMark[] = [];

/** A file's marks, read when it opens; `hasFailed` when this device's store would not answer. */
export const useFileMarks = (
  location: SheetMusicLocation | undefined,
  locationKey: string | undefined,
  store: MarksStore = getMarksStore(),
): {
  hasFailed: boolean;
  /** The last change is on screen but could not be stored. */
  hasUnsaved: boolean;
  isLoaded: boolean;
  marks: readonly SheetMusicMark[];
} => {
  const marks = useSyncExternalStore(store.subscribe, () =>
    location ? store.getSnapshot(location) : undefined,
  );
  const hasUnsaved = useSyncExternalStore(store.subscribe, () =>
    location ? store.hasUnsaved(location) : false,
  );
  const [failedKey, setFailedKey] = useState<string>();

  useEffect(() => {
    let isCurrent = true;

    if (location) {
      void store.load(location).then((wasRead) => {
        if (isCurrent && !wasRead) {
          setFailedKey(locationKey);
        }
      });
    }

    return () => {
      isCurrent = false;
    };
    // The key stands for the location, which is a new object on each render.
  }, [locationKey, store]);

  return {
    hasFailed: failedKey !== undefined && failedKey === locationKey && !marks,
    hasUnsaved,
    isLoaded: marks !== undefined,
    marks: marks ?? NO_MARKS,
  };
};
