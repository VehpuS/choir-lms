import type { ItemIntro } from '@org/audio-library-models';
import type { PunchDraft } from '@org/audio-mixing';
import { useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import { TapTempoPad } from '../../intro/intro-sheet/tap-tempo-pad';
import {
  PUNCH_LEAD_IN_COPY,
  applyTappedBpm,
  applyTypedBpm,
  getPunchLeadInView,
} from './punch-lead-in-model';

const { colors, radius, space, type } = appTheme;
const BPM_FIELD_WIDTH = 72;

type UpdateDraft = (update: (current: PunchDraft) => PunchDraft) => void;

const SwitchRow = ({
  label,
  source,
  value,
  disabled,
  onChange,
}: {
  label: string;
  source: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) => (
  <View style={styles.switchBlock}>
    <View style={styles.switchRow}>
      <Text style={[styles.label, disabled ? styles.disabled : null]}>
        {label}
      </Text>
      <Switch
        accessibilityLabel={label}
        disabled={disabled}
        onValueChange={onChange}
        value={value}
      />
    </View>
    <Text style={styles.hint}>{source}</Text>
  </View>
);

/** A typed BPM and `Tap`, for a track whose intro has no tempo. */
const TempoRow = ({
  bpmText,
  setDraft,
}: {
  bpmText: string;
  setDraft: UpdateDraft;
}) => {
  const [isTapping, setTapping] = useState(false);

  return (
    <>
      <View style={styles.switchRow}>
        <Text style={styles.label}>{PUNCH_LEAD_IN_COPY.tempoLabel}</Text>
        <View style={styles.tempoControls}>
          <TextInput
            accessibilityLabel={PUNCH_LEAD_IN_COPY.bpmLabel}
            defaultValue={bpmText}
            inputMode="decimal"
            key={bpmText}
            keyboardType="decimal-pad"
            onEndEditing={(event) => {
              const text = event.nativeEvent.text;

              setDraft((current) => applyTypedBpm(current, text));
            }}
            placeholder="BPM"
            placeholderTextColor={colors.textMuted}
            style={styles.bpmInput}
          />
          <OutlinedActionButton
            label={
              isTapping
                ? PUNCH_LEAD_IN_COPY.hideTapLabel
                : PUNCH_LEAD_IN_COPY.tapLabel
            }
            onPress={() => setTapping((current) => !current)}
          />
        </View>
      </View>
      {isTapping ? (
        <TapTempoPad
          onUse={(bpm) => setDraft((current) => applyTappedBpm(current, bpm))}
        />
      ) : null}
    </>
  );
};

/**
 * `Count in` and `Starting note` under `Before you sing` (track-lead-in 5.1,
 * design §10), each with where its values come from, and a tempo to type or
 * tap when the track's intro has none.
 */
export const PunchLeadInControls = ({
  draft,
  intro,
  setDraft,
}: {
  draft: PunchDraft;
  intro: ItemIntro | undefined;
  setDraft: UpdateDraft;
}) => {
  const view = getPunchLeadInView(draft, intro);

  return (
    <>
      <SwitchRow
        label={PUNCH_LEAD_IN_COPY.countInLabel}
        onChange={(value) =>
          setDraft((current) => ({ ...current, countIn: value }))
        }
        source={view.countInSource}
        value={Boolean(draft.countIn)}
      />
      {view.needsTempo && draft.countIn ? (
        <TempoRow bpmText={view.bpmText} setDraft={setDraft} />
      ) : null}
      <SwitchRow
        disabled={!view.canPlayNote}
        label={PUNCH_LEAD_IN_COPY.startingNoteLabel}
        onChange={(value) =>
          setDraft((current) => ({ ...current, startingNote: value }))
        }
        source={view.startingNoteSource}
        value={view.canPlayNote && Boolean(draft.startingNote)}
      />
      {view.addedNote ? (
        <Text style={styles.hint}>{view.addedNote}</Text>
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  bpmInput: {
    borderColor: colors.borderChip,
    borderRadius: radius.md,
    borderWidth: 1,
    color: colors.text,
    fontVariant: ['tabular-nums'],
    minHeight: space.touchTarget,
    minWidth: BPM_FIELD_WIDTH,
    paddingHorizontal: space.sm,
  },
  disabled: { color: colors.textMuted },
  hint: { ...type.rowMeta, color: colors.textMuted },
  label: { ...type.rowMeta, color: colors.text },
  switchBlock: { gap: space.xs },
  switchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tempoControls: { alignItems: 'center', flexDirection: 'row', gap: space.sm },
});
