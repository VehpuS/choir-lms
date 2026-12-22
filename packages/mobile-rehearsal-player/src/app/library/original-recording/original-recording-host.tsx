import type {
  NamedLoop,
  OriginalRecordingLink,
} from '@org/audio-library-models';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';

import { subscribeToSavedItemRequests } from '../components/saved-item-menu/saved-item-requests';
import type { DriveLibrarySource } from '../drive/utils/drive-library-view-model';
import type { useSavedTrackPlayback } from '../playback/hooks/use-saved-track-playback';
import { CAN_EMBED_ORIGINAL_RECORDING } from './components/original-recording-embed';
import { OriginalRecordingListenSheet } from './components/original-recording-listen-sheet';
import { OriginalRecordingSheet } from './components/original-recording-sheet';
import type {
  OriginalRecordingItem,
  useSourceOriginalLinks,
} from './hooks/use-source-original-links';

type OriginalRecordingHostProps = {
  library: {
    canMutateLibrary: boolean;
    originalLinks: ReturnType<typeof useSourceOriginalLinks>;
    savedLibrarySources: readonly DriveLibrarySource[];
    savedLoops: readonly NamedLoop[];
  };
  playback: Pick<
    ReturnType<typeof useSavedTrackPlayback>,
    'playbackState' | 'toggleActivePlayback'
  >;
};

/**
 * Opens the `Original recording` sheet when any menu asks for it over the
 * saved-item request channel. A loop or adjusted track opens its owning
 * track's links.
 */
export const OriginalRecordingHost = ({
  library,
  playback,
}: OriginalRecordingHostProps) => {
  const { canMutateLibrary, originalLinks, savedLibrarySources, savedLoops } =
    library;
  const [item, setItem] = useState<OriginalRecordingItem | null>(null);
  const [listening, setListening] = useState<OriginalRecordingLink | null>(
    null,
  );

  useEffect(() => {
    return subscribeToSavedItemRequests((request) => {
      if (request.action !== 'original-recording') {
        return;
      }

      setListening(null);

      if (request.kind === 'loop') {
        const loop = savedLoops.find(({ id }) => id === request.id);

        setItem(loop ? { id: loop.id, sourceId: loop.sourceId } : null);
        return;
      }

      setItem(savedLibrarySources.find(({ id }) => id === request.id) ?? null);
    });
  }, [savedLibrarySources, savedLoops]);

  const resolution = item ? originalLinks.originalLinksFor(item) : null;

  if (!item || !resolution?.owner) {
    return null;
  }

  const openLink = (link: OriginalRecordingLink) => {
    void Linking.openURL(link.url);
  };

  // Two players at once would sound over each other, so the practice track
  // pauses when the original starts (design Decision 3).
  const listen = (link: OriginalRecordingLink) => {
    if (playback.playbackState === 'playing') {
      void playback.toggleActivePlayback();
    }

    setListening(link);
  };

  return (
    <>
      <OriginalRecordingSheet
        canMutate={canMutateLibrary}
        links={resolution.links}
        onAdd={(addition) => originalLinks.addOriginalLink(item, addition)}
        onClose={() => {
          setItem(null);
          setListening(null);
        }}
        onListen={CAN_EMBED_ORIGINAL_RECORDING ? listen : undefined}
        onOpen={openLink}
        onRemove={(link) => originalLinks.removeOriginalLink(item, link.id)}
        onRename={(link, label) =>
          originalLinks.renameOriginalLink(item, link.id, label)
        }
        ownerName={resolution.owner.name}
      />
      {listening ? (
        <OriginalRecordingListenSheet
          link={listening}
          onClose={() => {
            setListening(null);
          }}
          onOpen={openLink}
        />
      ) : null}
    </>
  );
};
