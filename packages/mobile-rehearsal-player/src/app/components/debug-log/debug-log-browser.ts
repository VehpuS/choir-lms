import type { DebugLogScope } from './debug-log-watchers';

/** Native has no page to watch yet; the log still records what areas write. */
export const createBrowserDebugLogScope = (): DebugLogScope | null => null;
