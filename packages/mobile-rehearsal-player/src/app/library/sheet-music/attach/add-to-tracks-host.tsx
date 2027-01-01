import {
  toSheetMusicAddition,
  type DriveAudioSource,
} from '@org/audio-library-models';
import { useEffect, useMemo, useState } from 'react';

import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';
import {
  getCompositeStore,
  useComposites,
} from '../../composite/store/composite-store-instance';
import type { useSourceSheetMusic } from '../hooks/use-source-sheet-music';
import {
  subscribeToLibrarySheetMusicRequests,
  type AddToTracksRequest,
} from '../saved/library-sheet-music-requests';
import { AddToTracksSheet } from './add-to-tracks-sheet';
import { attachToTargets } from './attach-to-targets';
import { buildAttachTargets, describeAttachResult } from './attach-targets';

type AddToTracksHostProps = {
  library: {
    savedLibrarySources: readonly (DriveLibrarySource & DriveAudioSource)[];
    sheetMusic: Pick<ReturnType<typeof useSourceSheetMusic>, 'addSheetMusic'>;
  };
};

/**
 * Links a score to tracks and composites when the Sheet music view or Files
 * asks for it. Each gets a link of its own; the score asked from stays as it is.
 */
export const AddToTracksHost = ({ library }: AddToTracksHostProps) => {
  const { savedLibrarySources, sheetMusic } = library;
  const [request, setRequest] = useState<AddToTracksRequest | null>(null);
  const composites = useComposites();

  useEffect(
    () =>
      subscribeToLibrarySheetMusicRequests((next) => {
        if (next.kind === 'add-to-tracks') {
          setRequest(next);
        }
      }),
    [],
  );

  const targets = useMemo(
    () =>
      request
        ? buildAttachTargets({
            composites,
            source: request.source,
            tracks: savedLibrarySources,
          })
        : [],
    [composites, request, savedLibrarySources],
  );

  if (!request) {
    return null;
  }

  return (
    <AddToTracksSheet
      onAdd={async (chosen) => {
        const addition = toSheetMusicAddition(request.source);
        const result = await attachToTargets(chosen, {
          toComposite: (id) => getCompositeStore().addSheetMusic(id, addition),
          toTrack: async (id) => {
            const track = savedLibrarySources.find(
              (source) => source.id === id,
            );

            return track !== undefined
              ? sheetMusic.addSheetMusic(track, addition)
              : false;
          },
        });

        setRequest(null);
        request.onNote?.(describeAttachResult(request.source.label, result));
      }}
      onClose={() => setRequest(null)}
      scoreName={request.source.label}
      targets={targets}
    />
  );
};
