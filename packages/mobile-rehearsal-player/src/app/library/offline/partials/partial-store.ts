import type { PartialStore } from './partial-store-types';

/** Native keeps no part-way files: every read misses and writes do nothing. */
export const partialStore: PartialStore = {
  async append() {
    return undefined;
  },
  async clear() {
    return undefined;
  },
  async read() {
    return null;
  },
  async remove() {
    return undefined;
  },
  async totalBytes() {
    return 0;
  },
};
