import type { OriginalRecordingLink } from '@org/audio-library-models';
import { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';

import { setFloatingVideoWanted } from '../../../components/floating-video/floating-video-store';
import { useVideoSurface } from '../../../components/floating-video/use-video-surface';
import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import { BottomSheetSurface } from '../../components/bottom-sheet-surface';
import {
  describeOriginalRecordingRow,
  getOriginalRecordingEmbedFrame,
} from '../original-recording-model';
import { OriginalRecordingEmbed } from './original-recording-embed';

type OriginalRecordingListenSheetProps = {
  link: OriginalRecordingLink;
  onClose: () => void;
  onOpen: (link: OriginalRecordingLink) => void;
};

/** `Listen`: the link in its service's official player, and `Open in …`. */
export const OriginalRecordingListenSheet = ({
  link,
  onClose,
  onOpen,
}: OriginalRecordingListenSheetProps) => {
  const frame = getOriginalRecordingEmbedFrame(link);
  const { openLabel } = describeOriginalRecordingRow(link);

  // Two players are never on screen: a YouTube track waits, paused, and one
  // that plays small closes.
  useVideoSurface('blocking');
  useEffect(() => {
    setFloatingVideoWanted(false);
  }, []);

  return (
    <BottomSheetSurface
      eyebrow="Original recording"
      footer={
        <>
          <OutlinedActionButton
            icon="open-in-new"
            label={openLabel}
            onPress={() => {
              onOpen(link);
            }}
          />
          <OutlinedActionButton label="Done" onPress={onClose} />
        </>
      }
      isVisible={true}
      onClose={onClose}
      title={link.label}
    >
      {frame ? (
        <>
          <OriginalRecordingEmbed frame={frame} />
          <Text style={styles.copy}>{frame.sourceLine}</Text>
        </>
      ) : null}
    </BottomSheetSurface>
  );
};

const styles = StyleSheet.create({
  copy: {
    ...appTheme.type.body,
    color: appTheme.colors.textMuted,
    lineHeight: 20,
  },
});
