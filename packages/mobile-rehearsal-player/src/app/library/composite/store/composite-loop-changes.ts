/**
 * Tells open loop lists that a composite edit changed its loops in storage
 * (trimmed or removed them), since the composite list alone does not show it.
 */
const listeners = new Set<() => void>();

export const notifyCompositeLoopsChanged = (): void => {
  listeners.forEach((listener) => listener());
};

export const subscribeCompositeLoopsChanged = (
  listener: () => void,
): (() => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};
