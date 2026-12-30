import { useSyncExternalStore } from 'react';

import type { CardOffset } from '../../practice-tools/practice-tools-card/card-position-model';

// Where the person dragged the small player, kept for the session: in the
// shell's content and, separately, over a viewer. Null until it is dragged.
export type SmallPlayerPlace = 'corner' | 'window';

type Offsets = Record<SmallPlayerPlace, CardOffset | null>;

let current: Offsets = { corner: null, window: null };
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

export const setSmallPlayerOffset = (
  place: SmallPlayerPlace,
  offset: CardOffset,
) => {
  current = { ...current, [place]: offset };
  listeners.forEach((listener) => {
    listener();
  });
};

export const useSmallPlayerOffset = (place: SmallPlayerPlace) => {
  const read = () => current[place];

  return useSyncExternalStore(subscribe, read, read);
};
