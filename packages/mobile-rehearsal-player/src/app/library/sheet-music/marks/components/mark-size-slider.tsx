import { Slider } from '@miblanchard/react-native-slider';
import {
  MARK_SIZE_RANGES,
  type SheetMusicMarkKind,
} from '@org/audio-library-models';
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
  kind: Exclude<SheetMusicMarkKind, 'comment'>;
  onChange: (size: number, phase: StyleChangePhase) => void;
  onDone: () => void;
  style: MarkStyle;
};

const SIZE_STEPS = { highlight: 1, pen: 0.2, text: 1 } as const;
const HIGHLIGHT_OPACITY = 0.55;

const firstOf = (value: number | number[]) =>
  Array.isArray(value) ? (value[0] ?? 0) : value;

/** The line or letter as it will look, on white like the score. */
const SizePreview = ({
  kind,
  style,
}: Pick<MarkSizeSliderProps, 'kind' | 'style'>) => {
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

/** How wide a line is, or how tall a text, with a live preview beside it. */
export const MarkSizeSlider = ({
  kind,
  onChange,
  onDone,
  style,
}: MarkSizeSliderProps) => {
  const { max, min } = MARK_SIZE_RANGES[kind];
  const size = style.size ?? min;
  const step = SIZE_STEPS[kind];

  return (
    <View style={styles.row}>
      <SizePreview kind={kind} style={style} />
      <View
        {...interactionGuardProps}
        style={[styles.slider, continuousInteractionGuardStyle]}
      >
        <AccessibleSlider
          label={kind === 'text' ? 'Text size' : 'Width'}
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
