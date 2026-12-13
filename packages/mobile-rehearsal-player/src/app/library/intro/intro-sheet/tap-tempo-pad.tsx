import {
  addIntroTap,
  EMPTY_TAP_RUN,
  TAP_MIN_FOR_TEMPO,
  readIntroTaps,
} from '@org/audio-library-models';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import { introSheetStyles } from './intro-controls';

const PAD_SIZE = 168;

// react-native-web waits 50 ms before `onPressIn` and drops a quicker tap
// unless the Pressable also has `onPress`, so a quick click never counted.
// A tap is timed when it lands, on web and native alike.
const IMMEDIATE_PRESS_IN = { delayPressIn: 0, unstable_pressDelay: 0 };

/** The clock taps are timed on; replaced in specs. */
const now = () => globalThis.performance?.now() ?? Date.now();

type TapTempoPadProps = {
  /** Uses the tapped tempo; the pad stays open to tap again. */
  onUse: (bpm: number) => void;
  clock?: () => number;
};

/**
 * `Tap the tempo` (track-lead-in design §10): a large round pad showing the
 * running tempo and the tap count, with `Start over` and `Use <bpm>`.
 */
export const TapTempoPad = ({ clock = now, onUse }: TapTempoPadProps) => {
  const [run, setRun] = useState(EMPTY_TAP_RUN);
  const { bpm, tapCount } = readIntroTaps(run);
  const shownBpm = bpm === null ? null : Math.round(bpm * 10) / 10;

  return (
    <View style={styles.panel}>
      <Pressable
        {...IMMEDIATE_PRESS_IN}
        accessibilityHint="Tap along with the beat you feel"
        accessibilityLabel="Tap"
        accessibilityRole="button"
        onPressIn={() => {
          setRun((current) => addIntroTap(current, { atMs: clock() }));
        }}
        style={({ pressed }) => [
          styles.pad,
          pressed ? styles.padPressed : null,
        ]}
      >
        <Text style={styles.padBpm}>
          {shownBpm === null ? 'Tap' : `${shownBpm}`}
        </Text>
        <Text style={introSheetStyles.helper}>
          {shownBpm === null
            ? `${tapCount} of ${TAP_MIN_FOR_TEMPO} taps`
            : `BPM from ${tapCount} taps`}
        </Text>
      </Pressable>
      <Text style={introSheetStyles.helper}>
        Tap along with the beat you feel. A pause of two beats starts over.
      </Text>
      <View style={styles.actions}>
        <OutlinedActionButton
          disabled={tapCount === 0}
          fill
          label="Start over"
          onPress={() => {
            setRun(EMPTY_TAP_RUN);
          }}
        />
        <OutlinedActionButton
          disabled={shownBpm === null}
          fill
          label={shownBpm === null ? 'Use' : `Use ${shownBpm}`}
          onPress={() => {
            if (shownBpm !== null) {
              onUse(shownBpm);
            }
          }}
          variant="accent"
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: appTheme.space.sm },
  pad: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: appTheme.colors.surfaceRaised,
    borderColor: appTheme.colors.accent,
    borderRadius: PAD_SIZE / 2,
    borderWidth: 2,
    height: PAD_SIZE,
    justifyContent: 'center',
    width: PAD_SIZE,
  },
  padBpm: {
    color: appTheme.colors.text,
    fontSize: 36,
    fontWeight: appTheme.fontWeight.medium,
  },
  padPressed: { backgroundColor: appTheme.colors.surfaceAccent },
  panel: { gap: appTheme.space.sm },
});
