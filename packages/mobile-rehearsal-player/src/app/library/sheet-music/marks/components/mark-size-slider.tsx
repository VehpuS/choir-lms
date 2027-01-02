import { Slider } from '@miblanchard/react-native-slider';
import { MARK_SIZE_RANGES, type MarkStyleKey } from '@org/audio-library-models';
import { StyleSheet, Text, View } from 'react-native';

import { AccessibleSlider } from '../../../../components/accessible-slider';
import {
  continuousInteractionGuardStyle,
  interactionGuardProps,
} from '../../../../components/interaction-guard';
import { appTheme } from '../../../../utils/theme';
import type { MarkStyle } from '../preferences/marks-preferences';
import type { StyleChangePhase } from '../session/use-marks-session';

type MarkSizeSliderProps = {
  onChange: (size: number, phase: StyleChangePhase) => void;
  onDone: () => void;
  style: MarkStyle;
  styleKey: Exclude<MarkStyleKey, 'comment'>;
};

const SIZES = {
  hairpin: { label: 'How wide it opens', step: 1 },
  highlight: { label: 'Width', step: 1 },
  line: { label: 'Width', step: 0.2 },
  pen: { label: 'Width', step: 0.2 },
  symbol: { label: 'Size', step: 1 },
  text: { label: 'Text size', step: 1 },
} as const satisfies Record<MarkSizeSliderProps['styleKey'], unknown>;
const HIGHLIGHT_OPACITY = 0.55;

const firstOf = (value: number | number[]) =>
  Array.isArray(value) ? (value[0] ?? 0) : value;

/** The line or letter as it will look, on white like the score. */
const SizePreview = ({
  kind,
  style,
}: {
  kind: 'highlight' | 'pen' | 'text';
  style: MarkStyle;
}) => {
  const size = style.size ?? 0;

  return (
    <View
      accessibilityElementsHidden
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={styles.preview}
    >
      {kind === 'text' ? (
        <Text
          style={[
            styles.letter,
            { color: style.color, fontSize: size, lineHeight: size * 1.2 },
          ]}
        >
          A
        </Text>
      ) : (
        <View
          style={{
            width: kind === 'highlight' ? '100%' : size,
            height: size,
            borderRadius: kind === 'highlight' ? 0 : size / 2,
            backgroundColor: style.color,
            opacity: kind === 'highlight' ? HIGHLIGHT_OPACITY : 1,
          }}
        />
      )}
    </View>
  );
};

/** How wide a stroke is, or how tall a text, with a live preview beside it. */
export const MarkSizeSlider = ({
  onChange,
  onDone,
  style,
  styleKey,
}: MarkSizeSliderProps) => {
  const { max, min } = MARK_SIZE_RANGES[styleKey];
  const size = style.size ?? min;
  const { label, step } = SIZES[styleKey];
  // The others show their size on the score, and need the room for their choices.
  const hasPreview =
    styleKey === 'highlight' || styleKey === 'pen' || styleKey === 'text';

  return (
    <View style={styles.row}>
      {hasPreview ? <SizePreview kind={styleKey} style={style} /> : null}
      <View
        {...interactionGuardProps}
        style={[styles.slider, continuousInteractionGuardStyle]}
      >
        <AccessibleSlider
          label={label}
          maximum={max}
          minimum={min}
          onChange={(next) => onChange(next, 'step')}
          step={step}
          value={size}
          valueText={`${Number(size.toFixed(1))}`}
        >
          <Slider
            containerStyle={styles.track}
            maximumTrackTintColor={appTheme.colors.divider}
            maximumValue={max}
            minimumTrackTintColor={appTheme.colors.accent}
            minimumValue={min}
            onSlidingComplete={onDone}
            onValueChange={(next) => onChange(firstOf(next), 'drag')}
            step={step}
            thumbTintColor={appTheme.colors.text}
            value={size}
          />
        </AccessibleSlider>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  letter: { fontWeight: '600' },
  preview: {
    width: appTheme.space.touchTarget,
    height: appTheme.space.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: appTheme.radius.md,
    backgroundColor: appTheme.colors.paper,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: appTheme.space.sm,
  },
  slider: { flex: 1 },
  track: { height: appTheme.space.touchTarget },
});
