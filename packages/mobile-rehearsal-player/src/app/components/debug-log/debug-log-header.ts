import { toLogValue, type DebugLogValue } from './debug-log-core';

/**
 * What the dump's header and the once-a-second sample ask the areas for
 * (in-app-debug-log design Decision 6), so the log's core knows nothing of
 * audio or any other area.
 */

type Provider = () => unknown;

const headers = new Map<string, Provider>();
const samplers = new Map<string, Provider>();
const clocks = new Map<string, Provider>();
const HEADER_TIMEOUT_MS = 2000;

export const registerDebugLogHeader = (name: string, provider: Provider) => {
  headers.set(name, provider);

  return () => {
    headers.delete(name);
  };
};

/** A source of the audio clock against the wall clock, read every few seconds while recording. */
export const registerDebugLogClock = (name: string, provider: Provider) => {
  clocks.set(name, provider);

  return () => {
    clocks.delete(name);
  };
};

/** The registered clocks, or null when none has anything to say. */
export const readDebugLogClocks = (): Record<string, DebugLogValue> | null => {
  const result: Record<string, DebugLogValue> = {};

  for (const [name, provider] of clocks) {
    try {
      const value = provider();

      if (value !== null && value !== undefined) {
        result[name] = toLogValue(value);
      }
    } catch (error) {
      result[name] = { error: toLogValue(error) };
    }
  }

  return Object.keys(result).length > 0 ? result : null;
};

export const registerDebugLogSampler = (name: string, sampler: Provider) => {
  samplers.set(name, sampler);

  return () => {
    samplers.delete(name);
  };
};

const withTimeout = <Value>(promise: Promise<Value>, ms: number) =>
  new Promise<Value>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timed out')), ms);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });

/** Every source of header information; one that fails or hangs is recorded in its place. */
export const collectDebugLogHeader = async (): Promise<
  Record<string, DebugLogValue>
> => {
  const result: Record<string, DebugLogValue> = {};

  for (const [name, provider] of headers) {
    try {
      result[name] = toLogValue(
        await withTimeout(Promise.resolve(provider()), HEADER_TIMEOUT_MS),
      );
    } catch (error) {
      result[name] = { error: toLogValue(error) };
    }
  }

  return result;
};

/** The current state of every sampler, each failure a small error value. */
export const readDebugLogSamples = (): Record<string, DebugLogValue> => {
  const result: Record<string, DebugLogValue> = {};

  for (const [name, sampler] of samplers) {
    try {
      result[name] = toLogValue(sampler());
    } catch (error) {
      result[name] = { error: toLogValue(error) };
    }
  }

  return result;
};
