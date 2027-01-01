import {
  readStoredCollection,
  writeStoredCollection,
  type StoredCollectionKind,
} from './practice-repository-storage.ts';

/**
 * A stored collection whose records are parsed where they are read, so one bad
 * record is dropped without failing the rest, and whose read-modify-write
 * turns run one after another per owner, so edits never overwrite each other.
 */
export const createParsedCollectionStorage = <Entity>(
  kind: StoredCollectionKind,
  parseList: (stored: readonly unknown[]) => Entity[],
) => {
  const queueByOwnerId = new Map<string, Promise<unknown>>();

  const runSerialized = <Result>(
    ownerId: string,
    operation: () => Promise<Result>,
  ): Promise<Result> => {
    const previous = queueByOwnerId.get(ownerId) ?? Promise.resolve();
    const turn = previous.then(operation, operation);

    queueByOwnerId.set(
      ownerId,
      turn.then(
        () => undefined,
        () => undefined,
      ),
    );

    return turn;
  };

  const read = async (ownerId: string): Promise<Entity[]> =>
    parseList(await readStoredCollection<unknown>(kind, ownerId));

  return {
    list: (ownerId: string) => runSerialized(ownerId, () => read(ownerId)),
    update: (ownerId: string, change: (entities: Entity[]) => Entity[]) =>
      runSerialized(ownerId, async () => {
        const next = change(await read(ownerId));

        await writeStoredCollection(kind, ownerId, next);

        return next;
      }),
  };
};
