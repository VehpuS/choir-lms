import type { ItemIntro } from '@org/audio-library-models';
import { useCallback } from 'react';

import {
  enqueueLibraryWrite,
  practiceRepository,
} from '../saved-rehearsal-library/use-saved-rehearsal-library';
import { LOCAL_REHEARSAL_LIBRARY_OWNER_ID } from '../storage/local-library-storage';

/** The saved item an intro belongs to: a track (by source id) or a loop. */
export type IntroTarget = { id: string; kind: 'loop' | 'track' };

type UseItemIntrosOptions = {
  canMutateLibrary: boolean;
  canMutateLoops: boolean;
  refreshLoops: () => Promise<void>;
  refreshSources: () => Promise<void>;
};

/**
 * Saves or removes an item's own intro (track-lead-in task 4.1). An adjusted
 * track's intro is its own; a loop never edits its track's.
 */
export const useItemIntros = ({
  canMutateLibrary,
  canMutateLoops,
  refreshLoops,
  refreshSources,
}: UseItemIntrosOptions) => {
  const saveIntro = useCallback(
    async (
      target: IntroTarget,
      intro: ItemIntro | undefined,
    ): Promise<boolean> => {
      const isLoop = target.kind === 'loop';

      if (isLoop ? !canMutateLoops : !canMutateLibrary) {
        return false;
      }

      try {
        await enqueueLibraryWrite(async () => {
          if (isLoop) {
            await practiceRepository.saveLoopIntro(
              LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
              target.id,
              intro ?? null,
            );
          } else {
            await practiceRepository.saveSourceIntro(
              LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
              target.id,
              intro ?? null,
            );
          }
        });
        await (isLoop ? refreshLoops() : refreshSources());
        return true;
      } catch {
        return false;
      }
    },
    [canMutateLibrary, canMutateLoops, refreshLoops, refreshSources],
  );

  return { saveIntro };
};
