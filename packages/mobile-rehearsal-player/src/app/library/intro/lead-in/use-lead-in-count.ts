import { useEffect, useState, useSyncExternalStore } from 'react';

import { getActiveLeadIn, subscribeActiveLeadIn } from './active-lead-in';
import { getLeadInCountModel } from './lead-in-count-model';

/** Often enough that a beat shows within a frame or two of its click. */
const TICK_MS = 40;

/** The count for the lead-in playing now, or null (track-lead-in 3.3). */
export const useLeadInCount = (now: () => number = Date.now) => {
  const active = useSyncExternalStore(
    subscribeActiveLeadIn,
    getActiveLeadIn,
    getActiveLeadIn,
  );
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!active) {
      return undefined;
    }

    const timer = setInterval(() => {
      setTick((tick) => tick + 1);
    }, TICK_MS);

    return () => {
      clearInterval(timer);
    };
  }, [active]);

  return active
    ? getLeadInCountModel(active.plan, now() - active.startedAtMs)
    : null;
};
