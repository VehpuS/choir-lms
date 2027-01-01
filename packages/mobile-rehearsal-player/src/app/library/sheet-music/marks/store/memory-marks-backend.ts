import type { MarksBackend, StoredFileMarks } from './marks-backend-types';

/** Keeps marks for as long as the page is open: for specs, and where a browser has no store. */
export const createMemoryMarksBackend = (
  initial: readonly StoredFileMarks[] = [],
): MarksBackend => {
  const records = new Map(initial.map((record) => [record.key, record]));

  return {
    get: async (key) => records.get(key),
    list: async () => [...records.values()],
    remove: async (key) => {
      records.delete(key);
    },
    write: async (next, { clearFirst } = {}) => {
      if (clearFirst) {
        records.clear();
      }

      next.forEach((record) => records.set(record.key, record));
    },
  };
};
