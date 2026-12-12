import { Slider } from '@miblanchard/react-native-slider';
import {
  MAX_TONE_INTO_MUSIC_BEATS,
  MAX_TONE_LEVEL_DB,
  MIN_TONE_INTO_MUSIC_BEATS,
  MIN_TONE_LEVEL_DB,
  midiToNoteName,
  PIANO_HIGHEST_MIDI,
  PIANO_LOWEST_MIDI,
  type IntroToneVoice,
} from '@org/audio-library-models';
import { useState, type Dispatch } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccessibleSlider } from '../../../components/accessible-slider';
import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { SegmentedControl } from '../../../components/segmented-control';
import { appTheme } from '../../../utils/theme';
import {
  IntroStepper,
  IntroSwitchRow,
  introSheetStyles,
} from './intro-controls';
import type { IntroDraft, IntroDraftAction, IntroSustainKind } from './model';
import { PianoNotePicker } from './piano-note-picker';

const VOICE_OPTIONS = [
  { label: 'Organ', value: 'organ' },
  { label: 'Piano', value: 'piano' },
] as const satisfies ReadonlyArray<{ label: string; value: IntroToneVoice }>;

const SUSTAIN_OPTIONS = [
  { label: 'First beat', value: 'first-beat' },
  { label: 'Until the music', value: 'until-music' },
  { label: 'Into it', value: 'into-music' },
] as const satisfies ReadonlyArray<{ label: string; value: IntroSustainKind }>;

const describeToneSource = (draft: IntroDraft, scoreLabel?: string) => {
  return draft.tone.source === 'score'
    ? (scoreLabel ?? 'From the score')
    : 'Your chosen note';
};

/** `Starting note`: the note heard before the music, its voice and length. */
export const StartingNoteSection = ({
  dispatch,
  draft,
  scoreLabel,
}: {
  dispatch: Dispatch<IntroDraftAction>;
  draft: IntroDraft;
  /** Where a score suggestion came from: "Alto's first note in the score". */
  scoreLabel?: string;
}) => {
  const { tone } = draft;
  const noteName = midiToNoteName(tone.midi);
  const [isPicking, setIsPicking] = useState(false);
  const pick = (midi: number) => {
    dispatch({ midi, source: 'piano', type: 'tone-note-changed' });
  };

  return (
    <View style={introSheetStyles.section}>
      <IntroSwitchRow
        label="Starting note"
        onChange={(value) => {
          dispatch({ type: 'tone-changed', value });
        }}
        value={draft.toneOn}
      />
      {draft.toneOn ? (
        <>
          <View
            accessibilityLabel={`Starting note ${noteName}`}
            style={styles.tile}
          >
            <Text style={styles.note}>{noteName}</Text>
            <Text style={introSheetStyles.helper}>
              {describeToneSource(draft, scoreLabel)}
            </Text>
          </View>
          <OutlinedActionButton
            icon="piano-keyboard"
            label={isPicking ? 'Hide the piano' : 'Pick on the piano instead'}
            onPress={() => {
              setIsPicking((picking) => !picking);
            }}
            selected={isPicking}
          />
          {isPicking ? (
            <>
              <PianoNotePicker midi={tone.midi} onPick={pick} />
              <IntroStepper
                canDecrease={tone.midi > PIANO_LOWEST_MIDI}
                canIncrease={tone.midi < PIANO_HIGHEST_MIDI}
                label={{
                  decrease: 'Starting note a semitone lower',
                  increase: 'Starting note a semitone higher',
                  value: 'Starting note',
                }}
                onStep={(direction) => {
                  pick(tone.midi + direction);
                }}
                valueText={noteName}
              />
            </>
          ) : null}
          <SegmentedControl
            accessibilityLabel="Starting note sound"
            onSelect={(voice) => {
              dispatch({ type: 'tone-voice-changed', voice });
            }}
            options={VOICE_OPTIONS}
            selectedValue={tone.voice}
            shape="pill"
          />
          <Text style={introSheetStyles.helper}>How long it sounds</Text>
          <SegmentedControl
            accessibilityLabel="How long it sounds"
            onSelect={(kind) => {
              dispatch({ kind, type: 'tone-sustain-changed' });
            }}
            options={SUSTAIN_OPTIONS}
            selectedValue={tone.sustain.kind}
          />
          {tone.sustain.kind === 'into-music' ? (
            <IntroStepper
              canDecrease={draft.toneIntoBeats > MIN_TONE_INTO_MUSIC_BEATS}
              canIncrease={draft.toneIntoBeats < MAX_TONE_INTO_MUSIC_BEATS}
              label={{
                decrease: 'Fewer beats into the music',
                increase: 'More beats into the music',
                value: 'Beats into the music',
              }}
              onStep={(direction) => {
                dispatch({ direction, type: 'tone-into-beats-stepped' });
              }}
              valueText={`${draft.toneIntoBeats}`}
            />
          ) : null}
          <AccessibleSlider
            label="Starting note level"
            maximum={MAX_TONE_LEVEL_DB}
            minimum={MIN_TONE_LEVEL_DB}
            onChange={(levelDb) => {
              dispatch({ levelDb, type: 'tone-level-changed' });
            }}
            step={1}
            value={tone.levelDb}
            valueText={`${tone.levelDb} dB`}
          >
            <View style={styles.levelRow}>
              <Text style={introSheetStyles.helper}>Level</Text>
              <Slider
                animateTransitions={false}
                containerStyle={styles.slider}
                maximumTrackTintColor={appTheme.colors.divider}
                maximumValue={MAX_TONE_LEVEL_DB}
                minimumTrackTintColor={appTheme.colors.accent}
                minimumValue={MIN_TONE_LEVEL_DB}
                onValueChange={(value) => {
                  dispatch({
                    levelDb: Array.isArray(value) ? (value[0] ?? 0) : value,
                    type: 'tone-level-changed',
                  });
                }}
                step={1}
                thumbTintColor={appTheme.colors.accent}
                value={tone.levelDb}
              />
              <Text style={styles.level}>{`${tone.levelDb} dB`}</Text>
            </View>
          </AccessibleSlider>
        </>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  level: {
    color: appTheme.colors.text,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    minWidth: 56,
    textAlign: 'right',
  },
  levelRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: appTheme.space.sm,
  },
  note: {
    color: appTheme.colors.text,
    fontSize: 28,
    fontWeight: appTheme.fontWeight.medium,
  },
  slider: { flex: 1 },
  tile: {
    backgroundColor: appTheme.colors.surfaceRaised,
    borderRadius: appTheme.radius.md,
    gap: appTheme.space.xs,
    padding: appTheme.space.md,
  },
});
