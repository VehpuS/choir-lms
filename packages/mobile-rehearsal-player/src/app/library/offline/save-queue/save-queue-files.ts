import type { SaveQueueFile } from './save-queue-types';

export type QueuedFile<File> = { attempt: number; file: File };

/**
 * The files of one save that are not done yet: those waiting their turn and
 * those downloading. Each file is in it once, however often it is added, and
 * `onFileWaiting` hears when a file joins and when it leaves.
 */
export const createSaveQueueFiles = <File extends SaveQueueFile>(
  onFileWaiting?: (file: File, isWaiting: boolean) => void,
) => {
  const pending: QueuedFile<File>[] = [];
  const ids = new Set<string>();
  const controllers = new Map<string, AbortController>();
  const cancelledIds = new Set<string>();

  const leave = (file: File) => {
    ids.delete(file.driveFileId);
    onFileWaiting?.(file, false);
  };

  return {
    /** Adds the files not in the save yet and returns them. */
    enqueue(files: readonly File[]): File[] {
      const added: File[] = [];

      files.forEach((file) => {
        if (ids.has(file.driveFileId)) {
          return;
        }

        ids.add(file.driveFileId);
        added.push(file);
        pending.push({ attempt: 0, file });
        onFileWaiting?.(file, true);
      });

      return added;
    },
    next: () => pending.shift(),
    /** Back to the list: at the front after a pause, at the end to retry. */
    requeue(queued: QueuedFile<File>, atFront: boolean) {
      if (atFront) {
        pending.unshift(queued);
      } else {
        pending.push(queued);
      }
    },
    has: (driveFileId: string) => ids.has(driveFileId),
    isPending: (file: File) => pending.some((entry) => entry.file === file),
    /** Takes a waiting file out of the list, if it is waiting. */
    takePending(driveFileId: string): File | undefined {
      const index = pending.findIndex(
        ({ file }) => file.driveFileId === driveFileId,
      );

      return index >= 0 ? pending.splice(index, 1)[0].file : undefined;
    },
    leave,
    /** Empties the list when the save ends and returns what never ran. */
    drain(): File[] {
      const left = pending.splice(0).map(({ file }) => file);

      left.forEach(leave);

      return left;
    },
    track(driveFileId: string, controller: AbortController) {
      controllers.set(driveFileId, controller);
    },
    untrack(driveFileId: string) {
      controllers.delete(driveFileId);
    },
    /** Stops a downloading file; true when it was downloading. */
    abortFile(driveFileId: string): boolean {
      const controller = controllers.get(driveFileId);

      if (!controller) {
        return false;
      }

      cancelledIds.add(driveFileId);
      controller.abort();

      return true;
    },
    /** True once for a file stopped by `abortFile`. */
    wasCancelled: (driveFileId: string) => cancelledIds.delete(driveFileId),
  };
};
