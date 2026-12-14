/** The stored start of a file that was downloading for a keep. */
export type PartialFile = {
  driveFileId: string;
  /** The parts in order; together they are the file's first bytes. */
  parts: Blob[];
  receivedBytes: number;
  /** The Drive version the bytes belong to. */
  version: string;
};

/**
 * Part-way downloads, kept apart from the audio cache (so its database needs
 * no upgrade): each file's parts are only ever appended, and the whole file's
 * parts go once it is stored or the save ends.
 */
export type PartialStore = {
  /** Adds the next part of a file; starts the file when `version` is new. */
  append: (
    driveFileId: string,
    version: string,
    part: Blob,
    receivedBytes: number,
  ) => Promise<void>;
  clear: () => Promise<void>;
  read: (driveFileId: string) => Promise<PartialFile | null>;
  remove: (driveFileId: string) => Promise<void>;
  /** Bytes held by every part-way file, for the storage figures. */
  totalBytes: () => Promise<number>;
  /**
   * Removes a file whose parts are not all there, and parts no file owns;
   * lists the files removed. Optional: a store that cannot be left half
   * written needs none.
   */
  repair?: () => Promise<{ removed: string[] }>;
};
