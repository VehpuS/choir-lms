import type { NamedLoop } from '@org/audio-library-models';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';

import { subscribeToSavedItemRequests } from '../components/saved-item-menu/saved-item-requests';
import type { DriveLibrarySource } from '../drive/utils/drive-library-view-model';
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
};

/**
 * Opens the `Original recording` sheet when any menu asks for it over the
 * saved-item request channel. A loop or adjusted track opens its owning
 * track's links.
 */
export const OriginalRecordingHost = ({
  library,
}: OriginalRecordingHostProps) => {
  const { canMutateLibrary, originalLinks, savedLibrarySources, savedLoops } =
    library;
  const [item, setItem] = useState<OriginalRecordingItem | null>(null);

  useEffect(() => {
    return subscribeToSavedItemRequests((request) => {
      if (request.action !== 'original-recording') {
        return;
      }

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

  return (
    <OriginalRecordingSheet
      canMutate={canMutateLibrary}
      links={resolution.links}
      onAdd={(addition) => originalLinks.addOriginalLink(item, addition)}
      onClose={() => {
        setItem(null);
      }}
      onOpen={(link) => {
        void Linking.openURL(link.url);
      }}
      onRemove={(link) => originalLinks.removeOriginalLink(item, link.id)}
      onRename={(link, label) =>
        originalLinks.renameOriginalLink(item, link.id, label)
      }
      ownerName={resolution.owner.name}
    />
  );
};
