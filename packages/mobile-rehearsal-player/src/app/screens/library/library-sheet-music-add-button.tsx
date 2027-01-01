import { StyleSheet, View } from 'react-native';

import { SurfaceIconButton } from '../../components/surface-icon-button';

/** The Sheet music view's floating `+`, where Files and Playlists have theirs. */
export const LibrarySheetMusicAddButton = ({
  onPress,
}: {
  onPress: () => void;
}) => (
  <View pointerEvents="box-none" style={styles.dock}>
    <SurfaceIconButton
      accessibilityLabel="Add sheet music"
      icon="plus"
      onPress={onPress}
      size={24}
      style={styles.button}
      tone="primary"
    />
  </View>
);

const styles = StyleSheet.create({
  button: { width: 58, height: 58 },
  dock: { position: 'absolute', right: 18, bottom: 10, zIndex: 15 },
});
