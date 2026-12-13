type Listener = () => void;

const listeners = new Set<Listener>();

/**
 * Puts away the Library's `Keep offline` notice from its card. The notice
 * lives in the saved library's state, which the card does not hold, so the
 * card asks over this small channel and the offline request handler clears it.
 */
export const requestDismissOfflineIssue = () => {
  listeners.forEach((listener) => {
    listener();
  });
};

export const subscribeToDismissOfflineIssue = (listener: Listener) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};
