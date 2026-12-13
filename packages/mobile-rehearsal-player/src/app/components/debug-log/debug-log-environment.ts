import { Platform } from 'react-native';

import type { DebugLogValue } from './debug-log-core';

type EnvironmentScope = {
  navigator?: {
    userAgent?: string;
    platform?: string;
    language?: string;
    languages?: readonly string[];
    onLine?: boolean;
    hardwareConcurrency?: number;
    standalone?: boolean;
  };
  matchMedia?: (query: string) => { matches: boolean };
  devicePixelRatio?: number;
  screen?: { width?: number; height?: number };
  document?: { visibilityState?: string };
  Intl?: typeof Intl;
};

const STANDALONE_QUERY = '(display-mode: standalone)';

/** What the dump's header says about the device and how the app runs on it. */
export const describeDebugLogEnvironment = (
  scope: EnvironmentScope = globalThis as unknown as EnvironmentScope,
): Record<string, DebugLogValue> => {
  const navigator = scope.navigator;
  let timeZone: string | null = null;

  try {
    timeZone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    // A runtime without Intl time zones; the header just lacks it.
  }

  return {
    platform: Platform.OS,
    userAgent: navigator?.userAgent ?? null,
    navigatorPlatform: navigator?.platform ?? null,
    language: navigator?.language ?? null,
    timeZone,
    // Added to the home screen (a standalone web app) or a browser tab.
    isHomeScreenApp:
      navigator?.standalone === true ||
      scope.matchMedia?.(STANDALONE_QUERY).matches === true,
    isOnline: navigator?.onLine ?? null,
    cpuCores: navigator?.hardwareConcurrency ?? null,
    pixelRatio: scope.devicePixelRatio ?? null,
    screen:
      scope.screen?.width !== undefined
        ? { width: scope.screen.width, height: scope.screen.height ?? null }
        : null,
    visibility: scope.document?.visibilityState ?? null,
  };
};
