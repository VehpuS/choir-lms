/** Who wants to know when a document was laid out again. */
export const createLayoutListeners = () => {
  const listeners = new Set<() => void>();

  return {
    notify: () => listeners.forEach((listener) => listener()),
    onLayoutChange: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
};
