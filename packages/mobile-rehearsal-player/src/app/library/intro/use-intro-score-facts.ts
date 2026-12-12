import type { SheetMusicSource } from '@org/audio-library-models';
import { useEffect, useMemo, useRef, useState } from 'react';

import { createAppSheetMusicLoader } from '../sheet-music/app-sheet-music-loader';
import { restoreMyPartsPreferences } from '../sheet-music/my-parts/my-parts-storage';
import {
  findIntroScoreFacts,
  partPreferencesOf,
  type IntroScoreFacts,
} from './intro-score-tone';

const NOTHING_READ: IntroScoreFacts = { tempos: [], tone: null };

/**
 * Reads the starting note and opening tempo an open item's scores suggest,
 * while the `Intro` sheet is open. Nothing until they are read, and when the
 * track has no readable score. A new list of sources starts a new read and
 * drops the last one.
 */
export const useIntroScoreFacts = ({
  getDriveAccessToken,
  sources,
}: {
  getDriveAccessToken: () => string | undefined;
  sources: readonly SheetMusicSource[] | null;
}): IntroScoreFacts => {
  const tokenReader = useRef(getDriveAccessToken);

  tokenReader.current = getDriveAccessToken;

  const loader = useMemo(
    () => createAppSheetMusicLoader(() => tokenReader.current()),
    [],
  );
  const [found, setFound] = useState<{
    sources: readonly SheetMusicSource[];
    facts: IntroScoreFacts;
  } | null>(null);

  useEffect(() => {
    if (!sources || sources.length === 0) {
      return;
    }

    const controller = new AbortController();

    void restoreMyPartsPreferences()
      .then((preferences) =>
        findIntroScoreFacts({
          loader,
          partPreferences: partPreferencesOf(preferences),
          signal: controller.signal,
          sources,
        }),
      )
      .then((facts) => {
        if (!controller.signal.aborted) {
          setFound({ facts, sources });
        }
      });

    return () => {
      controller.abort();
    };
  }, [loader, sources]);

  // A read for an earlier item is never shown for this one.
  return found && found.sources === sources ? found.facts : NOTHING_READ;
};
