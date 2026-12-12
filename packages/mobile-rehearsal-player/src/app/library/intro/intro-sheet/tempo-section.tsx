import {
  MAX_BEATS_PER_BAR,
  MAX_INTRO_BPM,
  MIN_BEATS_PER_BAR,
  MIN_INTRO_BPM,
  TEMPO_AGREEMENT_TOLERANCE,
  type IntroTempoCandidates,
} from '@org/audio-library-models';
import { useState, type Dispatch, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { SegmentedControl } from '../../../components/segmented-control';
import { appTheme } from '../../../utils/theme';
import {
  IntroSectionTitle,
  IntroStepper,
  introSheetStyles,
} from './intro-controls';
import type { IntroDraft, IntroDraftAction } from './model';
import { TapTempoPad } from './tap-tempo-pad';
import {
  meterLabel,
  meterPresetOf,
  METER_PRESETS,
  parseTypedBpm,
} from './tempo-draft';
import { TempoSources } from './tempo-sources';

const METER_OPTIONS = [
  ...METER_PRESETS.map(({ label }) => ({ label, value: label })),
  { label: 'Other', value: 'other' },
] as const;

const BPM_CHIPS = [
  {
    action: { direction: -1, type: 'tempo-bpm-stepped' },
    label: '−1',
    spoken: 'One BPM slower',
  },
  {
    action: { direction: 1, type: 'tempo-bpm-stepped' },
    label: '+1',
    spoken: 'One BPM faster',
  },
  {
    action: { factor: 0.5, type: 'tempo-bpm-scaled' },
    label: '÷2',
    spoken: 'Half the tempo',
  },
  {
    action: { factor: 2, type: 'tempo-bpm-scaled' },
    label: '×2',
    spoken: 'Double the tempo',
  },
] as const satisfies ReadonlyArray<{
  action: IntroDraftAction;
  label: string;
  spoken: string;
}>;

/** Whether two sources back the tempo in the draft (Decision 5). */
const isConfident = (draft: IntroDraft, candidates: IntroTempoCandidates) => {
  const bpm = draft.tempo?.bpm;

  return (
    bpm !== undefined &&
    candidates.candidates.some(
      (candidate) =>
        candidate.confident &&
        Math.abs(candidate.bpm - bpm) <= bpm * TEMPO_AGREEMENT_TOLERANCE,
    )
  );
};

/** The typed BPM: kept as text while typing, applied when the field is left. */
const BpmField = ({
  bpm,
  dispatch,
}: {
  bpm: number | undefined;
  dispatch: Dispatch<IntroDraftAction>;
}) => {
  const shown = bpm === undefined ? '' : `${bpm}`;
  const [text, setText] = useState(shown);
  const [typedFrom, setTypedFrom] = useState(shown);

  // A tempo set another way (a chip, a source, the pad) replaces the text.
  if (typedFrom !== shown) {
    setTypedFrom(shown);
    setText(shown);
  }

  const apply = () => {
    const typed = parseTypedBpm(text);

    if (typed === null) {
      setText(shown);
    } else if (typed !== bpm) {
      dispatch({ bpm: typed, type: 'tempo-bpm-typed' });
    }
  };

  return (
    <View style={styles.bpmRow}>
      <TextInput
        accessibilityHint={`From ${MIN_INTRO_BPM} to ${MAX_INTRO_BPM}`}
        accessibilityLabel="Tempo in BPM"
        inputMode="decimal"
        keyboardType="decimal-pad"
        onBlur={apply}
        onChangeText={setText}
        onSubmitEditing={apply}
        placeholder="—"
        placeholderTextColor={appTheme.colors.textMuted}
        returnKeyType="done"
        style={styles.bpmInput}
        value={text}
      />
      <Text style={styles.bpmUnit}>BPM</Text>
    </View>
  );
};

/** `Tempo`: the BPM, how sure it is, the meter, the pickup and its sources. */
export const TempoSection = ({
  audioCheck,
  candidates,
  dispatch,
  draft,
}: {
  /** The audio check's progress row, where the platform can check audio. */
  audioCheck?: ReactNode;
  candidates: IntroTempoCandidates;
  dispatch: Dispatch<IntroDraftAction>;
  draft: IntroDraft;
}) => {
  const { tempo } = draft;
  const [isTapping, setIsTapping] = useState(false);
  const [isOtherMeter, setIsOtherMeter] = useState(false);
  const preset = meterPresetOf(tempo);
  const shownPreset = isOtherMeter ? 'other' : preset;

  return (
    <View style={introSheetStyles.section}>
      <IntroSectionTitle title="Tempo" />
      <View style={styles.headline}>
        <BpmField bpm={tempo?.bpm} dispatch={dispatch} />
        {isConfident(draft, candidates) ? (
          <Text style={styles.badge}>Confident</Text>
        ) : null}
      </View>
      {tempo ? (
        <>
          <View style={styles.chips}>
            {BPM_CHIPS.map(({ action, label, spoken }) => (
              <OutlinedActionButton
                accessibilityLabel={spoken}
                key={label}
                label={label}
                onPress={() => {
                  dispatch(action);
                }}
              />
            ))}
          </View>
          <SegmentedControl
            accessibilityLabel="Meter"
            onSelect={(value) => {
              const chosen = METER_PRESETS.find(({ label }) => label === value);

              setIsOtherMeter(chosen === undefined);

              if (chosen) {
                dispatch({ meter: chosen.meter, type: 'tempo-meter-changed' });
              }
            }}
            options={METER_OPTIONS}
            selectedValue={shownPreset}
            shape="pill"
          />
          {shownPreset === 'other' ? (
            <IntroStepper
              canDecrease={tempo.beatsPerBar > MIN_BEATS_PER_BAR}
              canIncrease={tempo.beatsPerBar < MAX_BEATS_PER_BAR}
              label={{
                decrease: 'Fewer beats in a bar',
                increase: 'More beats in a bar',
                value: 'Meter',
              }}
              onStep={(direction) => {
                dispatch({ direction, type: 'tempo-beats-per-bar-stepped' });
              }}
              valueText={meterLabel(tempo)}
            />
          ) : null}
          <IntroStepper
            canDecrease={(tempo.pickupBeat ?? 1) > 1}
            canIncrease={(tempo.pickupBeat ?? 1) < tempo.beatsPerBar}
            label={{
              decrease: 'Music comes in on an earlier beat',
              increase: 'Music comes in on a later beat',
              value: 'Music comes in on beat',
            }}
            onStep={(direction) => {
              dispatch({ direction, type: 'tempo-pickup-stepped' });
            }}
            valueText={`${tempo.pickupBeat ?? 1}`}
          />
          <Text style={introSheetStyles.helper}>
            For a pickup, set the beat the music starts on. The count then stops
            just before it.
          </Text>
        </>
      ) : (
        <Text style={introSheetStyles.helper}>
          Type the tempo, tap it, or use one from the sources below.
        </Text>
      )}
      <TempoSources candidates={candidates} dispatch={dispatch} draft={draft} />
      {audioCheck}
      <OutlinedActionButton
        label={isTapping ? 'Hide the tap pad' : 'Tap the tempo'}
        onPress={() => {
          setIsTapping((tapping) => !tapping);
        }}
        selected={isTapping}
      />
      {isTapping ? (
        <TapTempoPad
          onUse={(bpm) => {
            dispatch({
              candidate: { bpm, source: 'tap' },
              type: 'tempo-candidate-used',
            });
          }}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    backgroundColor: appTheme.colors.surfaceAccent,
    borderRadius: appTheme.radius.md,
    color: appTheme.colors.accentOnTint,
    fontSize: 12.5,
    overflow: 'hidden',
    paddingHorizontal: appTheme.space.sm,
    paddingVertical: appTheme.space.xs,
  },
  bpmInput: {
    color: appTheme.colors.text,
    fontSize: 36,
    fontWeight: appTheme.fontWeight.medium,
    minWidth: 96,
    padding: 0,
  },
  bpmRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  bpmUnit: { color: appTheme.colors.textMuted, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: appTheme.space.sm },
  headline: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: appTheme.space.md,
    justifyContent: 'space-between',
  },
});
