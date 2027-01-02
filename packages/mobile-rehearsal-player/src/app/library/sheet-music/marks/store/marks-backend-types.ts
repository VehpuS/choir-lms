import type { SheetMusicFileMarks } from '@org/audio-library-models';

/** One file's stored marks, under its `sheetMusicLocationKey`. */
export type StoredFileMarks = SheetMusicFileMarks & { key: string };

/** Where marks are kept. What it returns was written by some version of the app: parse it. */
export type MarksBackend = {
  get(key: string): Promise<unknown>;
  list(): Promise<unknown[]>;
  /** Writes every record, and clears the rest first when asked, all or nothing. */
  write(
    records: readonly StoredFileMarks[],
    options?: { clearFirst?: boolean },
  ): Promise<void>;
  remove(key: string): Promise<void>;
};
