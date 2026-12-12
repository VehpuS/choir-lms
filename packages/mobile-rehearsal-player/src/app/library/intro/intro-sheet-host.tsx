import type { ItemIntro, NamedLoop } from '@org/audio-library-models';
import { useEffect, useState } from 'react';

import { subscribeToSavedItemRequests } from '../components/saved-item-menu/saved-item-requests';
import type { DriveLibrarySource } from '../drive/utils/drive-library-view-model';
import { IntroSheet } from './intro-sheet';
import type { IntroTarget, useItemIntros } from './use-item-intros';

type IntroSheetHostProps = {
  library: {
    intros: ReturnType<typeof useItemIntros>;
    savedLibrarySources: readonly DriveLibrarySource[];
    savedLoops: readonly NamedLoop[];
  };
};

type OpenIntro = {
  intro: ItemIntro | undefined;
  itemName: string;
  target: IntroTarget;
};

const resolveOpenIntro = (
  target: IntroTarget,
  library: IntroSheetHostProps['library'],
): OpenIntro | null => {
  if (target.kind === 'loop') {
    const loop = library.savedLoops.find(({ id }) => id === target.id);

    return loop ? { intro: loop.intro, itemName: loop.name, target } : null;
  }

  const source = library.savedLibrarySources.find(({ id }) => id === target.id);

  return source ? { intro: source.intro, itemName: source.name, target } : null;
};

/**
 * Opens the `Intro` sheet when any menu asks for it over the saved-item
 * request channel, for a saved track or loop (track-lead-in task 4.1).
 */
export const IntroSheetHost = ({ library }: IntroSheetHostProps) => {
  const [open, setOpen] = useState<OpenIntro | null>(null);

  useEffect(() => {
    return subscribeToSavedItemRequests((request) => {
      if (request.action !== 'edit-intro') {
        return;
      }

      setOpen(
        resolveOpenIntro({ id: request.id, kind: request.kind }, library),
      );
    });
  }, [library]);

  if (!open) {
    return null;
  }

  const close = () => {
    setOpen(null);
  };
  const save = async (intro: ItemIntro | undefined) => {
    if (await library.intros.saveIntro(open.target, intro)) {
      close();
    }
  };

  return (
    <IntroSheet
      intro={open.intro}
      itemName={open.itemName}
      key={`${open.target.kind}:${open.target.id}`}
      onClose={close}
      onRemove={() => save(undefined)}
      onSave={save}
    />
  );
};
