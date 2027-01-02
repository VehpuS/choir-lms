import type { MarkStyleKey } from '@org/audio-library-models';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '../../../../components/app-icon';
import { ariaStateProps } from '../../../../components/aria-state';
import {
  buttonInteractionGuardStyle,
  interactionGuardProps,
} from '../../../../components/interaction-guard';
import { appTheme } from '../../../../utils/theme';
import { colorPresetsOf } from '../preferences/marks-preferences';
import { AnyColorInput } from './any-color-input';

type MarkColorRowProps = {
  /** Undefined where the selected marks differ. */
  color: string | undefined;
  /** Whose presets these are. */
  styleKey: MarkStyleKey;
  /** A preset was tapped, or the picker passes over a color (`drag`). */
  onChange: (color: string, phase: 'drag' | 'step') => void;
  onPickerDone: () => void;
  /** The last color picked outside the presets. */
  pickedColor: string | undefined;
};

/** Five colors one tap away, and any other from the browser's picker. */
export const MarkColorRow = ({
  color,
  onChange,
  onPickerDone,
  pickedColor,
  styleKey,
}: MarkColorRowProps) => {
  const [isPickerFocused, setIsPickerFocused] = useState(false);
  const presets = colorPresetsOf(styleKey);
  const isOwnColor =
    color !== undefined && !presets.some((preset) => preset.color === color);
  const ownColor = isOwnColor ? color : pickedColor;

  return (
    <View accessibilityLabel="Color" role="group" style={styles.row}>
      {presets.map((preset) => {
        const isChosen = preset.color === color;

        return (
          <Pressable
            accessibilityLabel={preset.label}
            accessibilityRole="button"
            accessibilityState={{ selected: isChosen }}
            {...ariaStateProps({ selected: isChosen })}
            {...interactionGuardProps}
            key={preset.label}
            onPress={() => onChange(preset.color, 'step')}
            style={[styles.target, buttonInteractionGuardStyle]}
          >
            <View style={[styles.ring, isChosen ? styles.ringOn : undefined]}>
              <View
                style={[styles.swatch, { backgroundColor: preset.color }]}
              />
            </View>
          </Pressable>
        );
      })}
      <View
        {...interactionGuardProps}
        style={[
          styles.target,
          isPickerFocused ? styles.targetFocused : undefined,
        ]}
      >
        <View style={[styles.ring, isOwnColor ? styles.ringOn : undefined]}>
          <View
            style={[
              styles.swatch,
              styles.anySwatch,
              ownColor ? { backgroundColor: ownColor } : undefined,
            ]}
          >
            {ownColor ? null : (
              <AppIcon
                color={appTheme.colors.text}
                name="plus"
                size={PLUS_SIZE}
              />
            )}
          </View>
        </View>
        <AnyColorInput
          color={
            ownColor ?? color ?? presets[0]?.color ?? appTheme.colors.accent
          }
          onChange={(next) => onChange(next, 'drag')}
          onDone={onPickerDone}
          onFocusChange={setIsPickerFocused}
        />
      </View>
    </View>
  );
};

const PLUS_SIZE = 14;
const SWATCH_SIZE = 26;
const RING_WIDTH = 2;
const RING_GAP = 3;

const styles = StyleSheet.create({
  anySwatch: {
    alignItems: 'center',
    justifyContent: 'center',
    borderStyle: 'dashed',
  },
  ring: {
    padding: RING_GAP,
    borderWidth: RING_WIDTH,
    borderColor: appTheme.colors.transparent,
    borderRadius: appTheme.radius.pill,
  },
  ringOn: {
    borderColor: appTheme.colors.accentText,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  swatch: {
    width: SWATCH_SIZE,
    height: SWATCH_SIZE,
    borderWidth: 1,
    borderColor: appTheme.colors.icon,
    borderRadius: appTheme.radius.pill,
  },
  target: {
    width: appTheme.space.touchTarget,
    height: appTheme.space.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetFocused: {
    borderWidth: RING_WIDTH,
    borderColor: appTheme.colors.text,
    borderRadius: appTheme.radius.sm,
  },
});
