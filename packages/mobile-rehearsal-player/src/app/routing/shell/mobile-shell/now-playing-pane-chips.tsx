import type { PlayableItem } from '@org/audio-library-models';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '../../../components/app-icon';
import { useLyricsFor } from '../../../library/components/saved-item-menu/saved-item-availability-context';
import { shouldShowMiniPlayerLyrics } from '../../../library/lyrics/components/lyrics-viewer/model';
import { requestLyricsView } from '../../../library/lyrics/lyrics-view-request';
import { appTheme } from '../../../utils/theme';

const { colors, space } = appTheme;
const LYRICS_ICON_SIZE = 18;

type NowPlayingPaneChipsProps = {
  activePlayableItem: PlayableItem | null;
  /** `0:12–0:18` for a loop; null for a whole track. */
  loopLabel: string | null;
  /** Active speed and pitch, `0.90× · −2 st`; null when unshaped. */
  shapingLabel: string | null;
};

/** The pane's last row: the speed, pitch and loop, and the lyrics button. */
export const NowPlayingPaneChips = ({
  activePlayableItem,
  loopLabel,
  shapingLabel,
}: NowPlayingPaneChipsProps) => {
  const lyricsResolution = useLyricsFor({
    sourceId: activePlayableItem?.sourceId ?? '',
  });
  const chips = [shapingLabel, loopLabel].filter(
    (chip): chip is string => chip !== null,
  );

  return (
    <View style={styles.chipRow}>
      {chips.map((chip) => (
        <Text key={chip} style={styles.chip}>
          {chip}
        </Text>
      ))}
      {activePlayableItem && shouldShowMiniPlayerLyrics(lyricsResolution) ? (
        <Pressable
          accessibilityLabel="Show lyrics"
          accessibilityRole="button"
          onPress={() => {
            requestLyricsView({
              mode: 'peek',
              sourceId: activePlayableItem.sourceId,
            });
          }}
          style={({ pressed }) => [
            styles.lyricsButton,
            pressed ? styles.pressed : null,
          ]}
        >
          <AppIcon
            color={colors.accentText}
            name="text-align-left"
            size={LYRICS_ICON_SIZE}
          />
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.xs,
  },
  chip: {
    ...appTheme.type.rowMeta,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: appTheme.radius.pill,
    color: colors.textMuted,
  },
  lyricsButton: {
    width: space.touchTarget,
    height: space.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.88,
  },
});
