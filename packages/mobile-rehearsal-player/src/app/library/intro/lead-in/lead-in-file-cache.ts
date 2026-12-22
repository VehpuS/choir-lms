import type { LeadInPlan } from '@org/audio-mixing';

/**
 * Rendered lead-in files by plan (track-lead-in 7.3), so a plan rendered
 * ahead is ready the moment a background start needs it. The last few are
 * kept; older addresses are freed.
 */

const KEPT_FILES = 4;

export type LeadInFileCacheDependencies = {
  render: (plan: LeadInPlan) => Promise<Uint8Array[]>;
  createUrl: (parts: Uint8Array[]) => string;
  revokeUrl: (url: string) => void;
};

export const leadInPlanKey = (plan: LeadInPlan) => JSON.stringify(plan);

export const createLeadInFileCache = (
  dependencies: LeadInFileCacheDependencies,
) => {
  const files = new Map<string, Promise<string | null>>();
  // What each render came to, once it has; read without waiting.
  const settled = new Map<string, string>();

  const keep = (key: string, file: Promise<string | null>) => {
    files.set(key, file);

    while (files.size > KEPT_FILES) {
      const [oldestKey, oldest] = files.entries().next().value as [
        string,
        Promise<string | null>,
      ];

      files.delete(oldestKey);
      settled.delete(oldestKey);
      void oldest.then((url) => {
        if (url) {
          dependencies.revokeUrl(url);
        }
      });
    }
  };

  /** The plan's file address, rendering it if it is not ready; null on failure. */
  const urlFor = (plan: LeadInPlan): Promise<string | null> => {
    const key = leadInPlanKey(plan);
    const ready = files.get(key);

    if (ready) {
      // Most recently used goes last.
      files.delete(key);
      files.set(key, ready);
      return ready;
    }

    const file = dependencies
      .render(plan)
      .then((parts) => {
        const url = dependencies.createUrl(parts);

        // Freed already if it was dropped while it rendered.
        if (files.get(key) === file) {
          settled.set(key, url);
        }

        return url;
      })
      .catch(() => {
        files.delete(key);
        return null;
      });

    keep(key, file);
    return file;
  };

  /**
   * The plan's file address only if it is rendered already: a queue advance
   * in the background has to start sound now, with no wait (7.3).
   */
  const readyUrl = (plan: LeadInPlan): string | null =>
    settled.get(leadInPlanKey(plan)) ?? null;

  return { readyUrl, urlFor };
};
