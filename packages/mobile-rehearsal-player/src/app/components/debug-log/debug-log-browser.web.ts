import type { DebugLogScope, WatchedTarget } from './debug-log-watchers';

type EventTargetLike = {
  addEventListener: (type: string, listener: (event: never) => void) => void;
  removeEventListener: (type: string, listener: (event: never) => void) => void;
};

type BrowserScope = {
  addEventListener?: EventTargetLike['addEventListener'];
  removeEventListener?: EventTargetLike['removeEventListener'];
  document?: EventTargetLike & { visibilityState?: string };
  navigator?: {
    mediaDevices?: EventTargetLike & {
      enumerateDevices?: () => Promise<Array<{ kind: string; label: string }>>;
    };
    audioSession?: EventTargetLike & { state?: string; type?: string };
  };
};

const browser = () => globalThis as unknown as BrowserScope;

const targetFor = (name: WatchedTarget): EventTargetLike | undefined => {
  const scope = browser();

  switch (name) {
    case 'window':
      return scope.addEventListener && scope.removeEventListener
        ? (scope as unknown as EventTargetLike)
        : undefined;
    case 'document':
      return scope.document;
    case 'devices':
      return scope.navigator?.mediaDevices;
    case 'audioSession':
      return scope.navigator?.audioSession;
  }
};

/** The page's own events, devices and timers, for `installDebugLogWatchers`. */
export const createBrowserDebugLogScope = (): DebugLogScope | null => {
  if (!browser().document) {
    return null;
  }

  return {
    on: (name, type, listener) => {
      const target = targetFor(name);
      const handler = (event: never) =>
        listener(event as unknown as Record<string, unknown>);

      target?.addEventListener(type, handler);

      return () => target?.removeEventListener(type, handler);
    },
    visibilityState: () => browser().document?.visibilityState ?? 'unknown',
    audioSessionState: () => browser().navigator?.audioSession?.state ?? null,
    audioSessionType: () => browser().navigator?.audioSession?.type ?? null,
    now: () => globalThis.performance?.now?.() ?? Date.now(),
    listDevices: async () =>
      (await browser().navigator?.mediaDevices?.enumerateDevices?.())?.map(
        ({ kind, label }) => ({ kind, label }),
      ) ?? [],
    repeat: (callback, ms) => setInterval(callback, ms),
    stopRepeating: (handle) =>
      clearInterval(handle as ReturnType<typeof setInterval>),
  };
};
