import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AppIcon } from '../../../components/app-icon';
import { ariaStateProps } from '../../../components/aria-state';
import {
  buttonInteractionGuardStyle,
  interactionGuardProps,
} from '../../../components/interaction-guard';
import { appTheme } from '../../../utils/theme';

const STEP_ICON_SIZE = 22;

const StepButton = ({
  accessibilityLabel,
  disabled,
  icon,
  onPress,
}: {
  accessibilityLabel: string;
  disabled: boolean;
  icon: 'minus' | 'plus';
  onPress: () => void;
}) => {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      {...ariaStateProps({ disabled })}
      {...interactionGuardProps}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.stepButton,
        buttonInteractionGuardStyle,
        pressed && !disabled ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      <AppIcon color={appTheme.colors.icon} name={icon} size={STEP_ICON_SIZE} />
    </Pressable>
  );
};

/** A labelled switch row, as in Settings. */
export const IntroSwitchRow = ({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: boolean) => void;
  value: boolean;
}) => {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        onValueChange={onChange}
        value={value}
      />
    </View>
  );
};

/** A −/+ stepper with its value between the buttons. */
export const IntroStepper = ({
  canDecrease,
  canIncrease,
  label,
  onStep,
  valueSlot,
  valueText,
}: {
  canDecrease: boolean;
  canIncrease: boolean;
  /** What is stepped, read with the buttons: `Fewer bars`, `More bars`. */
  label: { decrease: string; increase: string; value: string };
  onStep: (direction: 1 | -1) => void;
  valueText: string;
  /** Shown between the buttons in place of `valueText`, such as a typed field. */
  valueSlot?: ReactNode;
}) => {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label.value}</Text>
      <View style={styles.stepper}>
        <StepButton
          accessibilityLabel={label.decrease}
          disabled={!canDecrease}
          icon="minus"
          onPress={() => {
            onStep(-1);
          }}
        />
        {valueSlot ?? (
          <Text
            accessibilityLabel={`${label.value} ${valueText}`}
            style={styles.stepperValue}
          >
            {valueText}
          </Text>
        )}
        <StepButton
          accessibilityLabel={label.increase}
          disabled={!canIncrease}
          icon="plus"
          onPress={() => {
            onStep(1);
          }}
        />
      </View>
    </View>
  );
};

export const IntroSectionTitle = ({ title }: { title: string }) => {
  return (
    <Text accessibilityRole="header" style={styles.sectionTitle}>
      {title}
    </Text>
  );
};

export const introSheetStyles = StyleSheet.create({
  stepperInput: {
    borderBottomColor: appTheme.colors.divider,
    borderBottomWidth: 1,
    color: appTheme.colors.text,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
    minWidth: 56,
    paddingVertical: 2,
    textAlign: 'center',
  },
  helper: {
    color: appTheme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  section: { gap: appTheme.space.sm },
});

const styles = StyleSheet.create({
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.8 },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: appTheme.space.sm,
    justifyContent: 'space-between',
    minHeight: appTheme.space.touchTarget,
  },
  rowLabel: {
    color: appTheme.colors.text,
    flexShrink: 1,
    fontSize: 15,
  },
  sectionTitle: {
    color: appTheme.colors.textMuted,
    fontSize: 13,
    fontWeight: appTheme.fontWeight.medium,
    textTransform: 'uppercase',
  },
  stepButton: {
    alignItems: 'center',
    borderColor: appTheme.colors.borderButton,
    borderRadius: appTheme.radius.md,
    borderWidth: 1,
    height: appTheme.space.touchTarget,
    justifyContent: 'center',
    width: appTheme.space.touchTarget,
  },
  stepper: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: appTheme.space.sm,
  },
  stepperValue: {
    color: appTheme.colors.text,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    minWidth: 56,
    textAlign: 'center',
  },
});
