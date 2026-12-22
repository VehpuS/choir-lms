import {
  rankIntroTempoCandidates,
  type IntroTempoCandidate,
  type ItemIntro,
} from '@org/audio-library-models';
import { useEffect, useMemo, useReducer } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { darkScrollbarStyle } from '../../../components/dark-scrollbar';
import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import { BottomSheetSurface } from '../../components/bottom-sheet-surface';
import { useLibraryFilesConfirmationFlow } from '../../selection/use-library-files-confirmation-flow';
import { analysisTempoCandidate } from '../analysis/intro-audio-analysis';
import {
  type StartAudioCheck,
  useIntroAnalysis,
} from '../analysis/use-intro-analysis';
import { AudioCheckRow } from './audio-check-row';
import { LeadInSection } from './lead-in-section';
import {
  createIntroDraft,
  hasUnsavedIntroEdits,
  introDraftReducer,
  introFromDraft,
  introUsesTempo,
  type IntroToneSuggestion,
} from './model';
import { INTRO_PREVIEW_MUSIC_MS } from '../lead-in/intro-preview';
import { describeIntroPreview } from './start-point';
import { StartPointSection, type StartPointTrack } from './start-point-section';
import { StartingNoteSection } from './starting-note-section';
import { TempoSection } from './tempo-section';

const NO_TEMPOS: readonly IntroTempoCandidate[] = [];

/** The sheet's first line (track-lead-in 7.4): music apps rarely have one. */
export const INTRO_ABOUT =
  'An intro plays before this item each time it starts from the beginning: a count, a short silence or a starting note, so you come in on time and in tune.';

export type IntroSheetProps = {
  /** The item's own saved intro; an adjusted track without one starts empty. */
  intro: ItemIntro | undefined;
  itemName: string;
  onClose: () => void;
  onRemove: () => Promise<void> | void;
  /** Saves the edited intro, or `undefined` when nothing is left to keep. */
  onSave: (intro: ItemIntro | undefined) => Promise<void> | void;
  /** Plays the edited intro's last bar into the music, for the start point. */
  onPreview?: (intro: ItemIntro) => void;
  /** A track's audio for the `Start point`; loops have none (their start is their own). */
  startPointTrack?: StartPointTrack;
  /** The opening tempos the track's score files give. */
  scoreTempos?: readonly IntroTempoCandidate[];
  /** Starts the audio check, where the platform can decode the item's audio. */
  startAudioCheck?: StartAudioCheck;
  suggestedTone?: IntroToneSuggestion | null;
  /** Where a score suggestion came from: "Alto's first note in the score". */
  suggestedToneLabel?: string;
};

/**
 * The `Intro` sheet (track-lead-in task 4.1, design §10): what plays before
 * a track or loop when it starts from its beginning.
 */
export const IntroSheet = ({
  intro,
  itemName,
  onClose,
  onRemove,
  onPreview,
  onSave,
  scoreTempos = NO_TEMPOS,
  startAudioCheck,
  startPointTrack,
  suggestedTone,
  suggestedToneLabel,
}: IntroSheetProps) => {
  const [draft, dispatch] = useReducer(
    introDraftReducer,
    { intro, suggestedTone },
    createIntroDraft,
  );
  const suggestedMidi = suggestedTone?.midi;
  const suggestedSource = suggestedTone?.source;

  // The score is read after the sheet opens, so its note can arrive late.
  useEffect(() => {
    if (suggestedMidi !== undefined && suggestedSource !== undefined) {
      dispatch({
        suggestion: { midi: suggestedMidi, source: suggestedSource },
        type: 'tone-suggested',
      });
    }
  }, [suggestedMidi, suggestedSource]);

  const fromMs = draft.trimStartMs ?? 0;
  const audioCheck = useIntroAnalysis(startAudioCheck, intro?.trimStartMs ?? 0);
  const analysis =
    audioCheck.state.status === 'done' &&
    audioCheck.state.outcome.kind === 'found'
      ? audioCheck.state.outcome.analysis
      : undefined;
  const found = useMemo(
    () => [
      ...scoreTempos,
      ...(analysis ? [analysisTempoCandidate(analysis)] : []),
    ],
    [analysis, scoreTempos],
  );
  const bestFound = useMemo(
    () => rankIntroTempoCandidates(found).suggested,
    [found],
  );

  // The best tempo the scores and the audio check give fills an item that has
  // none (Decision 5).
  useEffect(() => {
    if (bestFound) {
      dispatch({ candidate: bestFound, type: 'tempo-suggested' });
    }
  }, [bestFound]);

  // Taps the user used are checked against the other sources too.
  const tappedBpm = draft.tempo?.source === 'tap' ? draft.tempo.bpm : undefined;
  const candidates = useMemo(
    () =>
      rankIntroTempoCandidates([
        ...found,
        ...(tappedBpm === undefined
          ? []
          : [{ bpm: tappedBpm, source: 'tap' as const }]),
      ]),
    [found, tappedBpm],
  );
  const confirmation = useLibraryFilesConfirmationFlow();
  // The label names the score's note, so it shows only while that note is chosen.
  const scoreLabel =
    draft.tone.source === 'score' && draft.tone.midi === suggestedMidi
      ? suggestedToneLabel
      : undefined;
  const hasEdits = hasUnsavedIntroEdits(draft, intro);

  const requestClose = () => {
    if (!hasEdits) {
      onClose();
      return;
    }

    confirmation.requestConfirmation({
      content: {
        confirmLabel: 'Discard',
        message: 'Your changes to this intro have not been saved.',
        title: 'Discard changes?',
      },
      onConfirm: onClose,
    });
  };
  const requestRemove = () => {
    confirmation.requestConfirmation({
      content: {
        confirmLabel: 'Remove intro',
        message: `${itemName} will start straight away, with no count or starting note.`,
        title: 'Remove intro?',
      },
      onConfirm: onRemove,
    });
  };

  return (
    <BottomSheetSurface
      footer={
        <>
          <View style={styles.footerRow}>
            <OutlinedActionButton fill label="Cancel" onPress={requestClose} />
            <OutlinedActionButton
              disabled={!hasEdits}
              fill
              label="Save"
              onPress={() => {
                void onSave(introFromDraft(draft));
              }}
              variant="accent"
            />
          </View>
          {intro ? (
            <OutlinedActionButton
              label="Remove intro"
              onPress={requestRemove}
              variant="destructive"
            />
          ) : null}
        </>
      }
      isVisible
      onClose={requestClose}
      // One height, so Cancel and Save stay put as sections open and close.
      size="tall"
      title="Intro"
    >
      <ScrollView
        contentContainerStyle={styles.content}
        style={[darkScrollbarStyle, styles.scroll]}
      >
        <Text numberOfLines={2} style={styles.itemName}>
          {itemName}
        </Text>
        <Text style={styles.about}>{INTRO_ABOUT}</Text>
        <LeadInSection dispatch={dispatch} draft={draft} />
        {introUsesTempo(draft) ? (
          <TempoSection
            audioCheck={
              startAudioCheck ? (
                <AudioCheckRow
                  fromMs={fromMs}
                  onRun={() => {
                    audioCheck.run(fromMs);
                  }}
                  onStop={audioCheck.stop}
                  state={audioCheck.state}
                />
              ) : null
            }
            candidates={candidates}
            dispatch={dispatch}
            draft={draft}
          />
        ) : null}
        <StartingNoteSection
          dispatch={dispatch}
          draft={draft}
          scoreLabel={scoreLabel}
        />
        {startPointTrack ? (
          <StartPointSection
            dispatch={dispatch}
            draft={draft}
            firstBeatMs={analysis?.firstBeatMs}
            onPreview={
              onPreview
                ? () => {
                    onPreview(introFromDraft(draft) ?? {});
                  }
                : undefined
            }
            previewDescription={describeIntroPreview(
              draft.mode,
              INTRO_PREVIEW_MUSIC_MS,
            )}
            track={startPointTrack}
          />
        ) : null}
      </ScrollView>
      {confirmation.confirmationDialog}
    </BottomSheetSurface>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: appTheme.space.lg,
  },
  footerRow: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  about: {
    color: appTheme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  itemName: {
    ...appTheme.type.body,
    color: appTheme.colors.textMuted,
  },
  // Fills the tall sheet between the title and the footer, and scrolls.
  scroll: {
    flex: 1,
  },
});
