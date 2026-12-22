import {
  MAX_SILENT_LEAD_IN_SECONDS,
  MIN_SILENT_LEAD_IN_SECONDS,
} from '@org/audio-library-models';
import { useState, type Dispatch } from 'react';
import { Text, TextInput, View } from 'react-native';

import { SegmentedControl } from '../../../components/segmented-control';
import { appTheme } from '../../../utils/theme';
import {
  IntroSectionTitle,
  IntroStepper,
  IntroSwitchRow,
  introSheetStyles,
} from './intro-controls';
import {
  countLimits,
  type IntroCountUnit,
  type IntroDraft,
  type IntroDraftAction,
  type IntroLeadInMode,
  parseTypedSeconds,
} from './model';
import { describeIntroLeadIn } from './lead-in-summary';

const MODE_OPTIONS = [
  { label: 'Off', value: 'off' },
  { label: 'Silence', value: 'silent' },
  { label: 'Count', value: 'count' },
] as const satisfies ReadonlyArray<{ label: string; value: IntroLeadInMode }>;

const UNIT_OPTIONS = [
  { label: 'Bars', value: 'bars' },
  { label: 'Beats', value: 'beats' },
] as const satisfies ReadonlyArray<{ label: string; value: IntroCountUnit }>;

const formatSeconds = (seconds: number) => {
  return `${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)} s`;
};

/**
 * The silence's length, typed to a tenth of a second (track-lead-in 7.6): kept
 * as text while typing and applied when the field is left, like the BPM.
 */
const SilenceSecondsField = ({
  dispatch,
  seconds,
}: {
  dispatch: Dispatch<IntroDraftAction>;
  seconds: number;
}) => {
  const shown = formatSeconds(seconds);
  const [text, setText] = useState(shown);
  const [typedFrom, setTypedFrom] = useState(shown);

  // A step from the buttons replaces the text.
  if (typedFrom !== shown) {
    setTypedFrom(shown);
    setText(shown);
  }

  const apply = () => {
    const typed = parseTypedSeconds(text);

    if (typed === null) {
      setText(shown);
      return;
    }

    dispatch({ seconds: typed, type: 'silent-seconds-typed' });
    // The draft may clamp or round it to the same value, so show it again.
    setText(shown);
    setTypedFrom('');
  };

  return (
    <TextInput
      accessibilityHint={`From ${MIN_SILENT_LEAD_IN_SECONDS} to ${MAX_SILENT_LEAD_IN_SECONDS} seconds, to a tenth of a second`}
      accessibilityLabel="Silence in seconds"
      inputMode="decimal"
      keyboardType="decimal-pad"
      onBlur={apply}
      onChangeText={setText}
      onSubmitEditing={apply}
      placeholderTextColor={appTheme.colors.textMuted}
      returnKeyType="done"
      selectTextOnFocus
      style={introSheetStyles.stepperInput}
      value={text}
    />
  );
};

/** `Lead-in`: Off, Silence or Count, with the count's or silence's options. */
export const LeadInSection = ({
  dispatch,
  draft,
}: {
  dispatch: Dispatch<IntroDraftAction>;
  draft: IntroDraft;
}) => {
  const result = describeIntroLeadIn(draft);
  const limits = countLimits(draft.countUnit);
  const unitWord = draft.countUnit === 'bars' ? 'bars' : 'beats';

  return (
    <View style={introSheetStyles.section}>
      <IntroSectionTitle title="Lead-in" />
      <SegmentedControl
        accessibilityLabel="Lead-in"
        onSelect={(mode) => {
          dispatch({ mode, type: 'mode-changed' });
        }}
        options={MODE_OPTIONS}
        selectedValue={draft.mode}
      />
      {draft.mode === 'count' ? (
        <>
          <IntroStepper
            canDecrease={draft.countLength > limits.min}
            canIncrease={draft.countLength < limits.max}
            label={{
              decrease: `Fewer ${unitWord}`,
              increase: `More ${unitWord}`,
              value: 'Length',
            }}
            onStep={(direction) => {
              dispatch({ direction, type: 'count-length-stepped' });
            }}
            valueText={`${draft.countLength}`}
          />
          <SegmentedControl
            accessibilityLabel="Count in"
            onSelect={(unit) => {
              dispatch({ type: 'count-unit-changed', unit });
            }}
            options={UNIT_OPTIONS}
            selectedValue={draft.countUnit}
            shape="pill"
          />
        </>
      ) : null}
      {draft.mode === 'silent' ? (
        <IntroStepper
          canDecrease={draft.silentSeconds > MIN_SILENT_LEAD_IN_SECONDS}
          canIncrease={draft.silentSeconds < MAX_SILENT_LEAD_IN_SECONDS}
          label={{
            decrease: 'Shorter silence',
            increase: 'Longer silence',
            value: 'Silence',
          }}
          onStep={(direction) => {
            dispatch({ direction, type: 'silent-seconds-stepped' });
          }}
          valueSlot={
            <SilenceSecondsField
              dispatch={dispatch}
              seconds={draft.silentSeconds}
            />
          }
          valueText={formatSeconds(draft.silentSeconds)}
        />
      ) : null}
      {result ? <Text style={introSheetStyles.helper}>{result}</Text> : null}
      {draft.mode === 'count' ? (
        <>
          <IntroSwitchRow
            label="Accent the first beat of each bar"
            onChange={(value) => {
              dispatch({ type: 'accent-changed', value });
            }}
            value={draft.accentDownbeat}
          />
          <IntroSwitchRow
            label="Show the count on screen"
            onChange={(value) => {
              dispatch({ type: 'show-count-changed', value });
            }}
            value={draft.showVisualCount}
          />
        </>
      ) : null}
    </View>
  );
};
