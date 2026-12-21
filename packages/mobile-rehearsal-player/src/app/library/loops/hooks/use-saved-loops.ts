import { type NamedLoop } from '@org/audio-library-models';
import { AsyncStoragePracticeRepository } from '@org/audio-library-runtime';
import { useEffect, useRef, useState } from 'react';

import { subscribeCompositeLoopsChanged } from '../../composite/store/composite-loop-changes';
import { useComposites } from '../../composite/store/composite-store-instance';

import {
  LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
  verifyLocalLibraryStorage,
} from '../../storage/local-library-storage';
import type { SavedLoopIssue } from '../utils/saved-loop-view-model';
import { hasStaleCompositeLoops } from '../utils/composite-loop-staleness';

type SavedLoopReader = Pick<AsyncStoragePracticeRepository, 'listLoops'>;

const INITIAL_LOAD_ATTEMPTS = 2;
const STORAGE_UNAVAILABLE_ISSUE: SavedLoopIssue = {
  kind: 'storage',
  title: 'Saved loop storage unavailable',
  message:
    'This build could not access the device storage needed for saved practice loops.',
};
const practiceRepository = new AsyncStoragePracticeRepository();

const createMutationIssue = (
  kind: 'delete' | 'save',
  loop: Pick<NamedLoop, 'id' | 'name'>,
  error: unknown,
): SavedLoopIssue => {
  const detail = error instanceof Error ? error.message.trim() : '';
  const fallbackMessage =
    kind === 'delete'
      ? `The rehearsal library could not remove the loop "${loop.name}".`
      : `The rehearsal library could not save the loop "${loop.name}".`;

  return {
    kind,
    loopId: loop.id,
    title: kind === 'delete' ? 'Could not remove loop' : 'Could not save loop',
    message: detail ? `${fallbackMessage} ${detail}` : fallbackMessage,
  };
};

export const loadSavedLoops = async (
  repository: SavedLoopReader,
  ownerId: string,
) => {
  for (let attempt = 0; attempt < INITIAL_LOAD_ATTEMPTS; attempt += 1) {
    try {
      return await repository.listLoops(ownerId);
    } catch {
      if (attempt === INITIAL_LOAD_ATTEMPTS - 1) {
        return [] as NamedLoop[];
      }
    }
  }

  return [] as NamedLoop[];
};

export const useSavedLoops = () => {
  const [savedLoops, setSavedLoops] = useState<NamedLoop[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [issue, setIssue] = useState<SavedLoopIssue | null>(null);
  const [pendingLoopId, setPendingLoopId] = useState<string | null>(null);

  const refreshLoops = async () => {
    const nextLoops = await loadSavedLoops(
      practiceRepository,
      LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
    );

    setSavedLoops(nextLoops);
    setIssue(null);
    setIsLoading(false);
  };

  useEffect(() => {
    let isDisposed = false;

    const loadLoops = async () => {
      const storageReady = await verifyLocalLibraryStorage();

      if (isDisposed) {
        return;
      }

      if (!storageReady) {
        setIssue(STORAGE_UNAVAILABLE_ISSUE);
        setIsLoading(false);
        return;
      }

      const nextLoops = await loadSavedLoops(
        practiceRepository,
        LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
      );

      if (isDisposed) {
        return;
      }

      setSavedLoops(nextLoops);
      setIssue(null);
      setIsLoading(false);
    };

    void loadLoops();

    return () => {
      isDisposed = true;
    };
  }, []);

  // Deleting or renaming a composite changes its loops in storage (they go
  // with it, or take its new name), so the list is read again.
  const composites = useComposites();
  // Once composites have been read, an empty list means the last one was
  // deleted, and its loops went with it.
  const hasSeenComposites = useRef(false);
  hasSeenComposites.current ||= composites.length > 0;
  const hasStaleLoops = hasStaleCompositeLoops(savedLoops, composites, {
    compositesKnown: hasSeenComposites.current,
  });

  useEffect(() => {
    if (hasStaleLoops && issue?.kind !== 'storage') {
      void refreshLoops().catch(() => undefined);
    }
  }, [composites, hasStaleLoops]);

  // A stem edit that made a composite shorter trims its loops in storage.
  useEffect(
    () =>
      subscribeCompositeLoopsChanged(() => {
        void refreshLoops().catch(() => undefined);
      }),
    [],
  );

  return {
    canMutateLoops: issue?.kind !== 'storage',
    async deleteLoop(loop: NamedLoop) {
      if (issue?.kind === 'storage') {
        return false;
      }

      setPendingLoopId(loop.id);
      setIssue(null);

      try {
        const nextLoops = await practiceRepository.deleteLoop(
          loop.ownerId,
          loop.id,
        );

        setSavedLoops(nextLoops);
        return true;
      } catch (error) {
        setIssue(createMutationIssue('delete', loop, error));
        return false;
      } finally {
        setPendingLoopId((currentLoopId) => {
          return currentLoopId === loop.id ? null : currentLoopId;
        });
      }
    },
    isLoading,
    issue,
    pendingLoopId,
    refreshLoops,
    savedLoops,
    async saveLoop(loop: NamedLoop) {
      if (issue?.kind === 'storage') {
        return false;
      }

      setPendingLoopId(loop.id);
      setIssue(null);

      try {
        const nextLoops = await practiceRepository.saveLoop(loop);

        setSavedLoops(nextLoops);
        return true;
      } catch (error) {
        setIssue(createMutationIssue('save', loop, error));
        return false;
      } finally {
        setPendingLoopId((currentLoopId) => {
          return currentLoopId === loop.id ? null : currentLoopId;
        });
      }
    },
  };
};
