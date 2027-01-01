import {
  mergeSheetMusicMarks,
  parseSheetMusicFileMarks,
  parseSheetMusicFileMarksList,
  sheetMusicLocationKey,
  type SheetMusicFileMarks,
  type SheetMusicLocation,
  type SheetMusicMark,
} from '@org/audio-library-models';
import { differenceBy, sumBy } from 'es-toolkit';

import type { MarksBackend, StoredFileMarks } from './marks-backend-types';

export type MarksStore = {
  /** A file's marks as last read or saved; undefined until they were read. */
  getSnapshot(
    location: SheetMusicLocation,
  ): readonly SheetMusicMark[] | undefined;
  subscribe(listener: () => void): () => void;
  /**
   * Reads a file's marks; false when they could not be read. Marks that are
   * not stored yet are newer than what it reads, so they stay.
   */
  load(location: SheetMusicLocation): Promise<boolean>;
  /** Shows the marks at once and stores them; false when they were not stored. */
  save(
    location: SheetMusicLocation,
    marks: readonly SheetMusicMark[],
  ): Promise<boolean>;
  /** The last save of this file failed, so its marks are only on screen. */
  hasUnsaved(location: SheetMusicLocation): boolean;
  /** Every marked file as it is now, for a backup: what is not stored yet too. */
  list(): Promise<SheetMusicFileMarks[]>;
  /**
   * Adds marks to the ones here; a mark that is here already stays as it is.
   * Says how many found no room on a file that is full.
   */
  merge(files: readonly SheetMusicFileMarks[]): Promise<{ leftOut: number }>;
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

const findLeftOut = (
  added: readonly SheetMusicMark[],
  kept: readonly SheetMusicMark[],
): number => differenceBy(added, kept, ({ id }) => id).length;

/** All marks on this device, by file. Writes run one after another, in order. */
export const createMarksStore = (backend: MarksBackend): MarksStore => {
  const listeners = new Set<() => void>();
  const known = new Map<string, readonly SheetMusicMark[]>();
  // Marks given to `save` and not stored yet, or not storable: the newest there are.
  const unsaved = new Map<string, SheetMusicFileMarks>();
  const failed = new Set<string>();
  // Saves not started yet, one per file: a slider being dragged asks for many,
  // and only the last is worth writing.
  const waiting = new Map<string, Promise<boolean>>();
  let queue: Promise<unknown> = Promise.resolve();

  const notify = () => listeners.forEach((listener) => listener());
  const publish = (key: string, marks: readonly SheetMusicMark[]) => {
    known.set(key, marks);
    notify();
  };
  /** What was written is stored; marks saved meanwhile still wait. */
  const settle = (key: string, written: SheetMusicFileMarks | undefined) => {
    if (unsaved.get(key) === written) {
      unsaved.delete(key);
    }

    if (failed.delete(key)) {
      notify();
    }
  };
  const inOrder = <Result>(run: () => Promise<Result>): Promise<Result> => {
    const result = queue.then(run);

    queue = result.catch(() => undefined);

    return result;
  };
  const read = async (key: string): Promise<SheetMusicMark[]> =>
    unsaved.get(key)?.marks ??
    parseSheetMusicFileMarks(await backend.get(key))?.marks ??
    [];

  const save: MarksStore['save'] = (location, marks) => {
    const key = sheetMusicLocationKey(location);

    unsaved.set(key, { location, marks: [...marks] });
    publish(key, marks);

    const queued = waiting.get(key);

    if (queued) {
      return queued;
    }

    const result = inOrder(async () => {
      waiting.delete(key);

      const latest = unsaved.get(key);

      if (latest) {
        await (latest.marks.length > 0
          ? backend.write([toRecord(latest)])
          : backend.remove(key));
        settle(key, latest);
      }

      return true;
    }).catch(() => {
      failed.add(key);
      notify();

      return false;
    });

    waiting.set(key, result);

    return result;
  };

  const merge: MarksStore['merge'] = (files) =>
    inOrder(async () => {
      const merged = await Promise.all(
        files.map(async ({ location, marks: added }) => {
          const key = sheetMusicLocationKey(location);
          const before = unsaved.get(key);
          const marks = mergeSheetMusicMarks(await read(key), added);

          return { added, before, key, location, marks };
        }),
      );

      await backend.write(merged.map(toRecord));
      merged.forEach(({ added, before, key, location, marks }) => {
        const now = unsaved.get(key);

        if (now && now !== before) {
          // Drawn while this was being written: add to that instead.
          void save(location, mergeSheetMusicMarks(now.marks, added));
        } else {
          settle(key, before);
          publish(key, marks);
        }
      });

      return {
        leftOut: sumBy(merged, ({ added, marks }) => findLeftOut(added, marks)),
      };
    });

  return {
    copy: async (from, to) => {
      const marks = await inOrder(() => read(sheetMusicLocationKey(from)));

      if (marks.length > 0) {
        await merge([{ location: to, marks }]);
      }
    },
    getSnapshot: (location) => known.get(sheetMusicLocationKey(location)),
    hasUnsaved: (location) => failed.has(sheetMusicLocationKey(location)),
    list: () =>
      inOrder(async () => {
        const stored = parseSheetMusicFileMarksList(await backend.list());

        return [
          ...stored.filter(
            ({ location }) => !unsaved.has(sheetMusicLocationKey(location)),
          ),
          ...[...unsaved.values()].filter(({ marks }) => marks.length > 0),
        ];
      }),
    load: (location) => {
      const key = sheetMusicLocationKey(location);

      return inOrder(async () => {
        const marks = await read(key);

        if (!unsaved.has(key)) {
          publish(key, marks);
        }

        return true;
      }).catch(() => false);
    },
    merge,
    replaceAll: (files) =>
      inOrder(async () => {
        await backend.write(files.map(toRecord), { clearFirst: true });
        unsaved.clear();
        failed.clear();

        const next = new Map(
          files.map(({ location, marks }) => [
            sheetMusicLocationKey(location),
            marks,
          ]),
        );

        // A file that had marks and has none now is empty, not unread.
        [...known.keys()].forEach((key) => known.set(key, next.get(key) ?? []));
        next.forEach((marks, key) => known.set(key, marks));
        notify();
      }),
    save,
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
};
