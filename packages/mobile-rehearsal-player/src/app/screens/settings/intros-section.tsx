import { StyleSheet, Switch, Text, View } from 'react-native';

import {
  INTRO_SETTINGS_COPY,
  setPlayIntros,
  useIntroPreferences,
} from '../../library/intro/intro-preferences';
import { appTheme } from '../../utils/theme';

type IntrosSectionViewProps = {
  onPlayIntrosChange: (playIntros: boolean) => void;
  playIntros: boolean;
};

/** The `Play intros` switch, on by default. */
export const IntrosSectionView = ({
  onPlayIntrosChange,
  playIntros,
}: IntrosSectionViewProps) => {
  return (
    <View style={styles.section}>
      <Text style={styles.body}>{INTRO_SETTINGS_COPY.body}</Text>
      <View style={styles.row}>
        <Text style={styles.rowTitle}>
          {INTRO_SETTINGS_COPY.playIntrosLabel}
        </Text>
        <Switch
          accessibilityLabel={INTRO_SETTINGS_COPY.playIntrosLabel}
          onValueChange={onPlayIntrosChange}
          value={playIntros}
        />
      </View>
    </View>
  );
};

export const IntrosSection = () => {
  const { playIntros } = useIntroPreferences();

  return (
    <IntrosSectionView
      onPlayIntrosChange={setPlayIntros}
      playIntros={playIntros}
    />
  );
};

const styles = StyleSheet.create({
  body: {
    color: appTheme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: appTheme.space.sm,
    justifyContent: 'space-between',
  },
  rowTitle: {
    color: appTheme.colors.text,
    flexShrink: 1,
    fontSize: 15,
    fontWeight: appTheme.fontWeight.medium,
  },
  section: { gap: appTheme.space.sm },
});
