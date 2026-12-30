import { Slider } from '@miblanchard/react-native-slider';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { appTheme } from '../../utils/theme';
import {
  buttonInteractionGuardStyle,
  continuousInteractionGuardStyle,
  interactionGuardProps,
} from '../interaction-guard';
import { AccessibleSlider } from '../accessible-slider';

import { clampQueuePosition, resolveQueueMoveTargetIndex } from './model';
import { SafeAreaFrame } from '../safe-area-frame';
import { useVideoRoomAboveSheet } from '../floating-video/use-video-surface';
import { MotionModal } from '../motion-modal';

type QueueMovePositionDialogProps = {
  bodyText?: string;
  currentIndex: number;
  isVisible: boolean;
  itemCount: number;
  itemTitle: string;
  onCancel: () => void;
  onSubmit: (targetIndex: number) => void;
};

export const QueueMovePositionDialog = ({
  bodyText,
  currentIndex,
  isVisible,
  itemCount,
  itemTitle,
  onCancel,
  onSubmit,
}: QueueMovePositionDialogProps) => {
  const [draftPosition, setDraftPosition] = useState(
    clampQueuePosition(currentIndex + 1, itemCount),
  );

  useEffect(() => {
    if (!isVisible) {
      return;
    }

    setDraftPosition(clampQueuePosition(currentIndex + 1, itemCount));
  }, [currentIndex, isVisible, itemCount]);

  if (!isVisible || itemCount < 1) {
    return null;
  }

  const currentPosition = clampQueuePosition(currentIndex + 1, itemCount);
  const targetIndex = resolveQueueMoveTargetIndex({
    itemCount,
    sliderValue: draftPosition,
  });
  const videoRoom = useVideoRoomAboveSheet();
  const targetPosition = targetIndex + 1;
  const isSubmittingDisabled = targetPosition === currentPosition;

  return (
    <MotionModal
      animationType="fade"
      onRequestClose={onCancel}
      transparent
      visible={isVisible}
    >
      <View style={styles.overlay}>
        <SafeAreaFrame>
          <View style={[styles.placement, { marginTop: videoRoom }]}>
            <View style={styles.card}>
              <Text style={styles.title}>Move to position</Text>
              <Text style={styles.body}>
                {bodyText ??
                  `Choose a new queue position for ${itemTitle}. Playback continues while the queue updates.`}
              </Text>

              <View style={styles.positionSummaryRow}>
                <View style={styles.positionChip}>
                  <Text style={styles.positionChipLabel}>Current</Text>
                  <Text style={styles.positionChipValue}>
                    {currentPosition} of {itemCount}
                  </Text>
                </View>
                <View style={styles.positionChip}>
                  <Text style={styles.positionChipLabel}>Move to</Text>
                  <Text style={styles.positionChipValue}>
                    {targetPosition} of {itemCount}
                  </Text>
                </View>
              </View>

              <View
                {...interactionGuardProps}
                style={continuousInteractionGuardStyle}
              >
                <AccessibleSlider
                  label="Move to position"
                  maximum={itemCount}
                  minimum={1}
                  onChange={(nextValue) => {
                    setDraftPosition(
                      resolveQueueMoveTargetIndex({
                        itemCount,
                        sliderValue: nextValue,
                      }) + 1,
                    );
                  }}
                  step={1}
                  value={draftPosition}
                  valueText={`${draftPosition} of ${itemCount}`}
                >
                  <Slider
                    animateTransitions={false}
                    maximumTrackTintColor={appTheme.colors.divider}
                    maximumValue={itemCount}
                    minimumTrackTintColor={appTheme.colors.accent}
                    minimumValue={1}
                    onSlidingComplete={(nextValue) => {
                      setDraftPosition(
                        resolveQueueMoveTargetIndex({
                          itemCount,
                          sliderValue: nextValue,
                        }) + 1,
                      );
                    }}
                    onValueChange={(nextValue) => {
                      setDraftPosition(
                        resolveQueueMoveTargetIndex({
                          itemCount,
                          sliderValue: nextValue,
                        }) + 1,
                      );
                    }}
                    step={1}
                    thumbTintColor={appTheme.colors.accent}
                    thumbTouchSize={{ width: 36, height: 36 }}
                    trackClickable
                    value={draftPosition}
                  />
                </AccessibleSlider>
              </View>

              <View style={styles.scaleRow}>
                <Text style={styles.scaleLabel}>1</Text>
                <Text style={styles.scaleLabel}>{itemCount}</Text>
              </View>

              <View style={styles.actionRow}>
                <Pressable
                  accessibilityRole="button"
                  {...interactionGuardProps}
                  onPress={onCancel}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    buttonInteractionGuardStyle,
                    pressed ? styles.buttonPressed : undefined,
                  ]}
                >
                  <Text style={styles.secondaryButtonLabel}>Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  {...interactionGuardProps}
                  disabled={isSubmittingDisabled}
                  onPress={() => {
                    onSubmit(targetIndex);
                  }}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    buttonInteractionGuardStyle,
                    pressed && !isSubmittingDisabled
                      ? styles.buttonPressed
                      : undefined,
                    isSubmittingDisabled ? styles.buttonDisabled : undefined,
                  ]}
                >
                  <Text style={styles.primaryButtonLabel}>Move item</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </SafeAreaFrame>
      </View>
    </MotionModal>
  );
};

const styles = StyleSheet.create({
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  body: {
    color: appTheme.colors.secondaryText,
    fontSize: 14,
    lineHeight: 20,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonPressed: {
    opacity: 0.84,
  },
  card: {
    gap: 12,
    width: '92%',
    borderWidth: 1,
    borderColor: appTheme.colors.border,
    borderRadius: 16,
    padding: 16,
    backgroundColor: appTheme.colors.surface,
  },
  overlay: {
    flex: 1,
    backgroundColor: appTheme.colors.scrim,
  },
  // Inside the safe-area frame, so the scrim still reaches the screen edges.
  placement: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  positionChip: {
    flex: 1,
    gap: 2,
    borderWidth: 1,
    borderColor: appTheme.colors.border,
    borderRadius: 14,
    padding: 12,
    backgroundColor: appTheme.colors.bg,
  },
  positionChipLabel: {
    color: appTheme.colors.secondaryText,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  positionChipValue: {
    color: appTheme.colors.primaryText,
    fontSize: 15,
    fontWeight: '700',
  },
  positionSummaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingVertical: 12,
    backgroundColor: appTheme.colors.surfaceAccent,
  },
  primaryButtonLabel: {
    color: appTheme.colors.accentOnTint,
    fontSize: 14,
    fontWeight: '700',
  },
  scaleLabel: {
    color: appTheme.colors.secondaryText,
    fontSize: 12,
    fontWeight: '700',
  },
  scaleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  secondaryButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: appTheme.colors.border,
    borderRadius: 14,
    paddingVertical: 12,
    backgroundColor: appTheme.colors.surface,
  },
  secondaryButtonLabel: {
    color: appTheme.colors.primaryText,
    fontSize: 14,
    fontWeight: '700',
  },
  title: {
    color: appTheme.colors.primaryText,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
  },
});
