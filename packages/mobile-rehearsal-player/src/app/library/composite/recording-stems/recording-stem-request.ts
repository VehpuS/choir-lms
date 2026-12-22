import { useSyncExternalStore } from 'react';

/**
 * Asks for one of the `add a recording as a stem` sheets: the recording
 * picker for a composite (from its Mix panel), or the composite picker for a
 * recording (from its row). Null closes it.
 */
export type RecordingStemRequest =
  | { kind: 'pick-recording'; compositeId: string }
  | { kind: 'pick-composite'; recordingId: string };

let request: RecordingStemRequest | null = null;
const listeners = new Set<() => void>();

const publish = (next: RecordingStemRequest | null) => {
  request = next;
  listeners.forEach((listener) => listener());
};

export const requestRecordingStem = (next: RecordingStemRequest): void => {
  publish({ ...next });
};

export const closeRecordingStem = (): void => {
  publish(null);
};

export const useRecordingStemRequest = (): RecordingStemRequest | null =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    () => request,
  );
