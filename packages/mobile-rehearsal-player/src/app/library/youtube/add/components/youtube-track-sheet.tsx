import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { darkScrollbarStyle } from '../../../../components/dark-scrollbar';
import { OutlinedActionButton } from '../../../../components/outlined-action-button';
import { appTheme } from '../../../../utils/theme';
import { BottomSheetSurface } from '../../../components/bottom-sheet-surface';
import {
  checkYouTubeLink,
  YOUTUBE_LINK_HELP,
  YOUTUBE_TRACK_NOTICE,
} from '../youtube-add-model';

export type YouTubeTrackAddResult = 'added' | 'failed';

type YouTubeTrackSheetProps = {
  destinationLabel: string;
  /** Shows what YouTube tracks can and cannot do, until the first add. */
  showNotice: boolean;
  onAdd: (options: {
    videoId: string;
    name: string;
  }) => Promise<YouTubeTrackAddResult>;
  onClose: () => void;
};

/** `Add from YouTube`: paste a link and, optionally, a name. */
export const YouTubeTrackSheet = ({
  destinationLabel,
  onAdd,
  onClose,
  showNotice,
}: YouTubeTrackSheetProps) => {
  const [link, setLink] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [addedName, setAddedName] = useState<string | null>(null);
  const check = checkYouTubeLink(link);

  const submit = async () => {
    if (check.status !== 'ok') {
      setMessage(check.status === 'invalid' ? check.message : null);

      return;
    }

    setIsAdding(true);
    const result = await onAdd({ videoId: check.videoId, name });

    setIsAdding(false);

    if (result === 'added') {
      setAddedName(name.trim() || 'The video');
    } else {
      setMessage('The track wasn’t added. Try again.');
    }
  };

  if (addedName) {
    return (
      <BottomSheetSurface
        eyebrow="Add from YouTube"
        footer={<OutlinedActionButton label="Done" onPress={onClose} />}
        isVisible={true}
        onClose={onClose}
        title={`Added to ${destinationLabel}`}
      >
        <Text style={styles.copy}>
          {`${addedName} is in ${destinationLabel}. Tap it to play it in YouTube’s player.`}
        </Text>
      </BottomSheetSurface>
    );
  }

  return (
    <BottomSheetSurface
      eyebrow="Add from YouTube"
      footer={
        <View style={styles.row}>
          <OutlinedActionButton fill label="Cancel" onPress={onClose} />
          <OutlinedActionButton
            disabled={isAdding || check.status === 'empty'}
            fill
            label={isAdding ? 'Adding…' : 'Add track'}
            onPress={() => {
              void submit();
            }}
            variant="accent"
          />
        </View>
      }
      isVisible={true}
      onClose={onClose}
      title={`Add to ${destinationLabel}`}
    >
      <ScrollView
        contentContainerStyle={styles.stack}
        keyboardShouldPersistTaps="handled"
        style={[darkScrollbarStyle, styles.scroll]}
      >
        {showNotice ? (
          <Text style={styles.notice}>{YOUTUBE_TRACK_NOTICE}</Text>
        ) : null}
        <TextInput
          accessibilityLabel="YouTube link"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          onChangeText={(text) => {
            setLink(text);
            setMessage(null);
          }}
          placeholder="https://youtu.be/…"
          placeholderTextColor={appTheme.colors.textMuted}
          style={styles.field}
          value={link}
        />
        <TextInput
          accessibilityLabel="Name (optional)"
          onChangeText={setName}
          placeholder="Name (optional)"
          placeholderTextColor={appTheme.colors.textMuted}
          style={styles.field}
          value={name}
        />
        <Text style={styles.copy}>{YOUTUBE_LINK_HELP}</Text>
        {message ? <Text style={styles.error}>{message}</Text> : null}
      </ScrollView>
    </BottomSheetSurface>
  );
};

const styles = StyleSheet.create({
  copy: {
    ...appTheme.type.body,
    color: appTheme.colors.textMuted,
    lineHeight: 20,
  },
  error: {
    ...appTheme.type.body,
    color: appTheme.colors.danger,
    lineHeight: 20,
  },
  field: {
    minHeight: appTheme.space.touchTarget,
    borderWidth: 1,
    borderColor: appTheme.colors.borderChip,
    borderRadius: appTheme.radius.md,
    paddingHorizontal: appTheme.space.md,
    color: appTheme.colors.text,
    fontSize: appTheme.type.input.fontSize,
    backgroundColor: appTheme.colors.surface,
  },
  notice: {
    ...appTheme.type.body,
    color: appTheme.colors.textSecondary,
    lineHeight: 20,
  },
  row: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  stack: {
    gap: appTheme.space.sm,
  },
});
