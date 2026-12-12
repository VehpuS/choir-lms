import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  centredScrollOffset,
  createKeyboardLayout,
} from '../../piano/keyboard-layout';
import {
  clampScrollLeft,
  PIANO_COMPACT_KEY_HEIGHT,
} from '../../piano/piano-overlay-model';
import { usePianoPreferences } from '../../piano/piano-preferences';
import { usePianoSound } from '../../piano/use-piano-sound';
import { PianoKeyboard } from '../../piano/components/piano-overlay/piano-keyboard';
import { PianoScrollStrip } from '../../piano/components/piano-overlay/piano-scroll-strip';

type PianoNotePickerProps = {
  /** The chosen note, which the keys open centred on. */
  midi: number;
  onPick: (midi: number) => void;
};

/**
 * `Pick on the piano instead` (track-lead-in design §10): a short keyboard in
 * the `Intro` sheet. A key sounds as it is pressed and becomes the starting
 * note. It keeps its own scroll position, so the app's piano stays where the
 * user left it; key width and labels follow the piano settings.
 */
export const PianoNotePicker = ({ midi, onPick }: PianoNotePickerProps) => {
  const preferences = usePianoPreferences();
  const sound = usePianoSound();
  const layout = useMemo(
    () => createKeyboardLayout(preferences.keyWidth),
    [preferences.keyWidth],
  );
  const [viewportWidth, setViewportWidth] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const hasPlaced = useRef(false);

  useEffect(() => {
    // Opening the picker is a press, the moment browsers allow audio to start.
    sound.prime();
  }, []);

  // Opens on the chosen note once the keys know their width.
  useEffect(() => {
    if (viewportWidth === 0 || hasPlaced.current) {
      return;
    }

    hasPlaced.current = true;
    setScrollLeft(
      centredScrollOffset(
        { highest: midi, lowest: midi },
        viewportWidth,
        layout,
      ),
    );
  }, [layout, midi, viewportWidth]);

  const shownScrollLeft = clampScrollLeft(
    scrollLeft,
    viewportWidth,
    layout.stripWidth,
  );

  return (
    <View style={styles.picker}>
      <PianoKeyboard
        keyHeight={PIANO_COMPACT_KEY_HEIGHT}
        labelOptions={preferences}
        layout={layout}
        onPress={(pressed) => {
          sound.press(pressed);
          onPick(pressed);
        }}
        onRelease={sound.release}
        onScrollLeftChange={setScrollLeft}
        onViewportWidthChange={setViewportWidth}
        scrollLeft={shownScrollLeft}
        sounding={new Set([...sound.sounding, midi])}
      />
      <PianoScrollStrip
        onScrollLeftChange={setScrollLeft}
        scrollLeft={shownScrollLeft}
        stripWidth={layout.stripWidth}
        viewportWidth={viewportWidth}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  picker: {
    borderRadius: 8,
    overflow: 'hidden',
  },
});
