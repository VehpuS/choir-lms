import {
  createLoopPlayableItem,
  createTrackPlayableItem,
  type ItemIntro,
  type NamedLoop,
  type PlayableItem,
  type SheetMusicSource,
} from '@org/audio-library-models';
import { useEffect, useMemo, useRef, useState } from 'react';

import { subscribeToSavedItemRequests } from '../components/saved-item-menu/saved-item-requests';
import type { DriveLibrarySource } from '../drive/utils/drive-library-view-model';
import type { useSavedTrackPlayback } from '../playback/hooks/use-saved-track-playback';
import type { useSourceSheetMusic } from '../sheet-music/hooks/use-source-sheet-music';
import { startIntroAnalysis } from './analysis/start-intro-analysis';
import type { StartAudioCheck } from './analysis/use-intro-analysis';
import { IntroSheet } from './intro-sheet';
import type { IntroTarget, useItemIntros } from './use-item-intros';
import { useIntroScoreFacts } from './use-intro-score-facts';

type IntroSheetHostProps = {
  /** The current Drive token, read when a score request starts. */
  getDriveAccessToken: () => string | undefined;
  library: {
    intros: ReturnType<typeof useItemIntros>;
    savedLibrarySources: readonly DriveLibrarySource[];
    savedLoops: readonly NamedLoop[];
    sheetMusic: ReturnType<typeof useSourceSheetMusic>;
  };
  playback: Pick<ReturnType<typeof useSavedTrackPlayback>, 'previewIntro'>;
};

type OpenIntro = {
  /** The item the audio check listens to. */
  audioItem?: PlayableItem;
  intro: ItemIntro | undefined;
  itemName: string;
  /** The owning track's attached scores, read for a starting note. */
  scores: readonly SheetMusicSource[];
  /** A track's audio for its start point; absent for a loop. */
  startPointTrack?: { durationMs: number; item: PlayableItem };
  target: IntroTarget;
};

const resolveOpenIntro = (
  target: IntroTarget,
  library: IntroSheetHostProps['library'],
): OpenIntro | null => {
  if (target.kind === 'loop') {
    const loop = library.savedLoops.find(({ id }) => id === target.id);
    // A loop reads its track's scores (sheet music design Decision 8).
    const scores = loop
      ? library.sheetMusic.sheetMusicFor({
          id: loop.id,
          sourceId: loop.sourceId,
        }).sheetMusic
      : [];

    const track = loop
      ? library.savedLibrarySources.find(({ id }) => id === loop.sourceId)
      : undefined;

    return loop
      ? {
          ...(track ? { audioItem: createLoopPlayableItem(loop, track) } : {}),
          intro: loop.intro,
          itemName: loop.name,
          scores,
          target,
        }
      : null;
  }

  const source = library.savedLibrarySources.find(({ id }) => id === target.id);

  return source
    ? {
        audioItem: createTrackPlayableItem(source),
        intro: source.intro,
        itemName: source.name,
        scores: library.sheetMusic.sheetMusicFor(source).sheetMusic,
        ...(source.durationMs
          ? {
              startPointTrack: {
                durationMs: source.durationMs,
                item: createTrackPlayableItem(source),
              },
            }
          : {}),
        target,
      }
    : null;
};

/**
 * Opens the `Intro` sheet when any menu asks for it over the saved-item
 * request channel, for a saved track or loop (track-lead-in task 4.1).
 */
export const IntroSheetHost = ({
  getDriveAccessToken,
  library,
  playback,
}: IntroSheetHostProps) => {
  const [open, setOpen] = useState<OpenIntro | null>(null);
  const { tempos: scoreTempos, tone: scoreTone } = useIntroScoreFacts({
    getDriveAccessToken,
    sources: open?.scores ?? null,
  });
  const readToken = useRef(getDriveAccessToken);
  readToken.current = getDriveAccessToken;
  const audioItem = open?.audioItem;
  const startAudioCheck = useMemo((): StartAudioCheck | undefined => {
    const start = startIntroAnalysis;

    return audioItem && start
      ? ({ fromMs, onStage }) =>
          start({
            accessToken: readToken.current() ?? null,
            item: audioItem,
            onStage,
            startMs: fromMs,
          })
      : undefined;
  }, [audioItem]);
  const suggestedTone = useMemo(
    () =>
      scoreTone ? { midi: scoreTone.midi, source: 'score' as const } : null,
    [scoreTone],
  );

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
      onPreview={(intro) => {
        if (open.startPointTrack) {
          void playback.previewIntro(open.startPointTrack.item, intro);
        }
      }}
      onRemove={() => save(undefined)}
      onSave={save}
      scoreTempos={scoreTempos}
      startAudioCheck={startAudioCheck}
      startPointTrack={open.startPointTrack}
      suggestedTone={suggestedTone}
      suggestedToneLabel={scoreTone?.label}
    />
  );
};
