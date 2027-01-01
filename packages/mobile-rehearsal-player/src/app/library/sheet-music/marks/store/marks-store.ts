import {
  mergeSheetMusicMarks,
  parseSheetMusicFileMarks,
  parseSheetMusicFileMarksList,
  sheetMusicLocationKey,
  type SheetMusicFileMarks,
  type SheetMusicLocation,
  type SheetMusicMark,
} from '@org/audio-library-models';

import type { MarksBackend, StoredFileMarks } from './marks-backend-types';

export type MarksStore = {
  /** A file's marks as last read or saved; undefined until they were read. */
  getSnapshot(
    location: SheetMusicLocation,
  ): readonly SheetMusicMark[] | undefined;
  subscribe(listener: () => void): () => void;
  /** Reads a file's marks; false when they could not be read. */
  load(location: SheetMusicLocation): Promise<boolean>;
  /** Shows the marks at once and stores them; false when they were not stored. */
  save(
    location: SheetMusicLocation,
    marks: readonly SheetMusicMark[],
  ): Promise<boolean>;
  /** Every marked file, for a backup. */
  list(): Promise<SheetMusicFileMarks[]>;
  /** Adds marks to the ones here; a mark that is here already stays as it is. */
  merge(files: readonly SheetMusicFileMarks[]): Promise<void>;
  /** Replaces all marks of all files. */
  replaceAll(files: readonly SheetMusicFileMarks[]): Promise<void>;
  /** Puts one file's marks on another too: a link whose file was copied to Drive. */
  copy(from: SheetMusicLocation, to: SheetMusicLocation): Promise<void>;
};

const toRecord = ({
  location,
  marks,
}: SheetMusicFileMarks): StoredFileMarks => ({
  key: sheetMusicLocationKey(location),
  location,
  marks,
});

/** All marks on this device, by file. Writes run one after another, in order. */
export const createMarksStore = (backend: MarksBackend): MarksStore => {
  const listeners = new Set<() => void>();
  const known = new Map<string, readonly SheetMusicMark[]>();
  // Saves not started yet, one per file: a slider being dragged asks for many,
  // and only the last is worth writing.
  const waiting = new Map<
    string,
    { marks: readonly SheetMusicMark[]; result: Promise<boolean> }
  >();
  let queue: Promise<unknown> = Promise.resolve();

  const publish = (key: string, marks: readonly SheetMusicMark[]) => {
    known.set(key, marks);
    listeners.forEach((listener) => listener());
  };
  const inOrder = <Result>(run: () => Promise<Result>): Promise<Result> => {
    const result = queue.then(run);

    queue = result.catch(() => undefined);

    return result;
  };
  const read = async (key: string): Promise<SheetMusicMark[]> =>
    parseSheetMusicFileMarks(await backend.get(key))?.marks ?? [];
  // Each file read anew: what is on screen may be older than what is stored.
  const merge = (files: readonly SheetMusicFileMarks[]) =>
    inOrder(async () => {
      const merged = await Promise.all(
        files.map(async (file) => {
          const key = sheetMusicLocationKey(file.location);

          return {
            ...file,
            marks: mergeSheetMusicMarks(await read(key), file.marks),
          };
        }),
      );

      await backend.write(merged.map(toRecord));
      merged.forEach(({ location, marks }) =>
        publish(sheetMusicLocationKey(location), marks),
      );
    });

  return {
    copy: async (from, to) => {
      const marks = await inOrder(() => read(sheetMusicLocationKey(from)));

      if (marks.length > 0) {
        await merge([{ location: to, marks }]);
      }
    },
    getSnapshot: (location) => known.get(sheetMusicLocationKey(location)),
    list: () =>
      inOrder(async () => parseSheetMusicFileMarksList(await backend.list())),
    load: (location) => {
      const key = sheetMusicLocationKey(location);

      return inOrder(async () => {
        publish(key, await read(key));

        return true;
      }).catch(() => false);
    },
    merge,
    replaceAll: (files) =>
      inOrder(async () => {
        await backend.write(files.map(toRecord), { clearFirst: true });

        const next = new Map(
          files.map(({ location, marks }) => [
            sheetMusicLocationKey(location),
            marks,
          ]),
        );

        // A file that had marks and has none now is empty, not unread.
        [...known.keys()].forEach((key) => known.set(key, next.get(key) ?? []));
        next.forEach((marks, key) => known.set(key, marks));
        listeners.forEach((listener) => listener());
      }),
    save: (location, marks) => {
      const key = sheetMusicLocationKey(location);

      publish(key, marks);

      const queued = waiting.get(key);

      if (queued) {
        queued.marks = marks;

        return queued.result;
      }

      const result = inOrder(async () => {
        const latest = waiting.get(key)?.marks ?? marks;

        waiting.delete(key);
        await (latest.length > 0
          ? backend.write([toRecord({ location, marks: [...latest] })])
          : backend.remove(key));

        return true;
      }).catch(() => false);

      waiting.set(key, { marks, result });

      return result;
    },
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
};
