import type { NamedLoop } from './rehearsal-domain.ts';

/**
 * What happens to a composite loop that starts at or after the composite's new
 * end, where there is nothing left to cut (composite-loops-and-markers 6.4).
 */
export type CompositeLoopPastEndRule = 'move-to-end' | 'remove' | 'keep';

export type CompositeLoopTrim =
  | { outcome: 'unchanged' }
  | { outcome: 'trimmed'; loop: NamedLoop }
  | { outcome: 'removed' };

const UNCHANGED: CompositeLoopTrim = { outcome: 'unchanged' };

/**
 * Whether an edit made a composite shorter. Both lengths must be known: an
 * unknown length (a stem whose track is missing or not yet measured) says
 * nothing, so nothing is trimmed on it.
 */
export const isCompositeShortened = (
  beforeMs: number | undefined,
  afterMs: number | undefined,
): afterMs is number =>
  beforeMs !== undefined && afterMs !== undefined && afterMs < beforeMs;

/**
 * Fits a composite loop inside a composite that got shorter, for good: a loop
 * that runs past the new end ends there; one that starts at or after it
 * follows `pastEnd`. Moving keeps the loop's length where the composite is
 * long enough, and otherwise covers the whole composite.
 */
export const trimCompositeLoopToLength = (
  loop: NamedLoop,
  lengthMs: number,
  options: { pastEnd: CompositeLoopPastEndRule; now: string },
): CompositeLoopTrim => {
  if (loop.endMs <= lengthMs) {
    return UNCHANGED;
  }

  if (loop.startMs < lengthMs) {
    return {
      outcome: 'trimmed',
      loop: { ...loop, endMs: lengthMs, updatedAt: options.now },
    };
  }

  if (options.pastEnd === 'remove') {
    return { outcome: 'removed' };
  }

  if (options.pastEnd === 'keep' || lengthMs <= 0) {
    return UNCHANGED;
  }

  const loopLengthMs = loop.endMs - loop.startMs;

  return {
    outcome: 'trimmed',
    loop: {
      ...loop,
      startMs: Math.max(0, lengthMs - loopLengthMs),
      endMs: lengthMs,
      updatedAt: options.now,
    },
  };
};
