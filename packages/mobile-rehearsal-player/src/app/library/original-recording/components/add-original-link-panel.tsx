import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { darkScrollbarStyle } from '../../../components/dark-scrollbar';
import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import type {
  OriginalLinkAddition,
  OriginalLinkAddStatus,
} from '../hooks/use-source-original-links';
import {
  ORIGINAL_RECORDING_HELP,
  describeOriginalLinkAddStatus,
} from '../original-recording-model';

type AddOriginalLinkPanelProps = {
  onAdd: (addition: OriginalLinkAddition) => Promise<OriginalLinkAddStatus>;
  onBack: () => void;
};

/** Paste a link and, optionally, a name; the service is read from the link. */
export const AddOriginalLinkPanel = ({
  onAdd,
  onBack,
}: AddOriginalLinkPanelProps) => {
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const submit = async () => {
    setIsAdding(true);
    const status = await onAdd({
      url,
      ...(label.trim().length > 0 ? { label } : {}),
    });

    setIsAdding(false);
    setMessage(describeOriginalLinkAddStatus(status));
  };

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.stack}
        keyboardShouldPersistTaps="handled"
        style={[darkScrollbarStyle, styles.scroll]}
      >
        <TextInput
          accessibilityLabel="Link to the original recording"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          onChangeText={(text) => {
            setUrl(text);
            setMessage(null);
          }}
          placeholder="https://"
          placeholderTextColor={appTheme.colors.textMuted}
          style={styles.field}
          value={url}
        />
        <TextInput
          accessibilityLabel="Name (optional)"
          onChangeText={setLabel}
          placeholder="Name (optional)"
          placeholderTextColor={appTheme.colors.textMuted}
          style={styles.field}
          value={label}
        />
        <Text style={styles.copy}>{ORIGINAL_RECORDING_HELP}</Text>
        {message ? <Text style={styles.error}>{message}</Text> : null}
      </ScrollView>
      <View style={styles.row}>
        <OutlinedActionButton fill label="Back" onPress={onBack} />
        <OutlinedActionButton
          disabled={isAdding || url.trim().length === 0}
          fill
          label="Add link"
          onPress={() => {
            void submit();
          }}
          variant="accent"
        />
      </View>
    </>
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
  row: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  // Shrinks under the sheet's height cap so Back and Add stay on screen.
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  stack: {
    gap: appTheme.space.sm,
  },
});
