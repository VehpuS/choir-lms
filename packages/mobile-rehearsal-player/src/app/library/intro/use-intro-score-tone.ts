import type { SheetMusicSource } from '@org/audio-library-models';
import { useEffect, useMemo, useRef, useState } from 'react';

import { createAppSheetMusicLoader } from '../sheet-music/app-sheet-music-loader';
import { restoreMyPartsPreferences } from '../sheet-music/my-parts/my-parts-storage';
import {
  findIntroScoreTone,
  partPreferencesOf,
  type IntroScoreTone,
} from './intro-score-tone';

/**
 * Reads the starting note an open item's score suggests, while the `Intro`
 * sheet is open. Null until it is read, and when the track has no readable
 * score. A new list of sources starts a new read and drops the last one.
 */
export const useIntroScoreTone = ({
  getDriveAccessToken,
  sources,
}: {
  getDriveAccessToken: () => string | undefined;
  sources: readonly SheetMusicSource[] | null;
}): IntroScoreTone | null => {
  const tokenReader = useRef(getDriveAccessToken);

  tokenReader.current = getDriveAccessToken;

  const loader = useMemo(
    () => createAppSheetMusicLoader(() => tokenReader.current()),
    [],
  );
  const [found, setFound] = useState<{
    sources: readonly SheetMusicSource[];
    tone: IntroScoreTone | null;
  } | null>(null);

  useEffect(() => {
    if (!sources || sources.length === 0) {
      return;
    }

    const controller = new AbortController();

    void restoreMyPartsPreferences()
      .then((preferences) =>
        findIntroScoreTone({
          loader,
          partPreferences: partPreferencesOf(preferences),
          signal: controller.signal,
          sources,
        }),
      )
      .then((tone) => {
        if (!controller.signal.aborted) {
          setFound({ sources, tone });
        }
      });

    return () => {
      controller.abort();
    };
  }, [loader, sources]);

  // A read for an earlier item is never shown for this one.
  return found && found.sources === sources ? found.tone : null;
};
