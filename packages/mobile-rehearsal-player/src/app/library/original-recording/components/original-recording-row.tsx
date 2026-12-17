import type { OriginalRecordingLink } from '@org/audio-library-models';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { OverflowMenuTrigger } from '../../../components/overflow-menu-trigger';
import { appTheme } from '../../../utils/theme';
import { OptionsMenuSheet } from '../../components/options-menu-sheet';
import { describeOriginalRecordingRow } from '../original-recording-model';

type OriginalRecordingRowProps = {
  disabled: boolean;
  link: OriginalRecordingLink;
  /** Plays the link in its official embed; absent where embeds are not offered. */
  onListen?: (link: OriginalRecordingLink) => void;
  onOpen: (link: OriginalRecordingLink) => void;
  onRemove: (link: OriginalRecordingLink) => void;
  onRename: (link: OriginalRecordingLink, label: string) => void;
};

/** One link: its label and service, `Listen` or `Open in …`, rename, remove. */
export const OriginalRecordingRow = ({
  disabled,
  link,
  onListen,
  onOpen,
  onRemove,
  onRename,
}: OriginalRecordingRowProps) => {
  const [draftLabel, setDraftLabel] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const row = describeOriginalRecordingRow(link);
  const listen = row.canListenHere ? onListen : undefined;

  if (draftLabel !== null) {
    return (
      <View style={styles.row}>
        <TextInput
          accessibilityLabel={`Label for ${link.label}`}
          autoFocus
          onChangeText={setDraftLabel}
          style={styles.field}
          value={draftLabel}
        />
        <View style={styles.actions}>
          <OutlinedActionButton
            fill
            label="Cancel"
            onPress={() => {
              setDraftLabel(null);
            }}
          />
          <OutlinedActionButton
            disabled={draftLabel.trim().length === 0}
            fill
            label="Save"
            onPress={() => {
              onRename(link, draftLabel);
              setDraftLabel(null);
            }}
            variant="accent"
          />
        </View>
      </View>
    );
  }

  const closeMenu = () => {
    setIsMenuOpen(false);
  };
  const menuActions = [
    ...(listen
      ? [
          {
            id: 'open',
            label: row.openLabel,
            onPress: () => {
              closeMenu();
              onOpen(link);
            },
          },
        ]
      : []),
    {
      id: 'rename',
      label: 'Rename',
      onPress: () => {
        closeMenu();
        setDraftLabel(link.label);
      },
    },
    {
      id: 'remove',
      label: 'Remove',
      onPress: () => {
        closeMenu();
        onRemove(link);
      },
      tone: 'destructive' as const,
    },
  ];

  return (
    <View style={styles.row}>
      <View style={styles.main}>
        <View style={styles.summary}>
          <Text numberOfLines={2} style={styles.label}>
            {link.label}
          </Text>
          <Text style={styles.detail}>{row.detail}</Text>
        </View>
        <OutlinedActionButton
          label={listen ? 'Listen' : row.openLabel}
          onPress={() => {
            if (listen) {
              listen(link);
              return;
            }

            onOpen(link);
          }}
          variant="accent"
        />
        <OverflowMenuTrigger
          accessibilityLabel={`${link.label} options`}
          disabled={disabled}
          onPress={() => {
            setIsMenuOpen(true);
          }}
          style={styles.overflowTrigger}
        />
      </View>
      <OptionsMenuSheet
        actions={menuActions}
        isVisible={isMenuOpen}
        onClose={closeMenu}
        title={link.label}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  detail: {
    ...appTheme.type.body,
    color: appTheme.colors.textMuted,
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
  label: {
    ...appTheme.type.body,
    color: appTheme.colors.text,
    fontWeight: '600',
  },
  main: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: appTheme.space.xs,
  },
  // The shared trigger is absolutely placed by default; here it sits in the row.
  overflowTrigger: {
    position: 'relative',
    right: 0,
    top: 0,
  },
  row: {
    gap: appTheme.space.xs,
    padding: appTheme.space.sm,
    borderWidth: 1,
    borderColor: appTheme.colors.borderChip,
    borderRadius: appTheme.radius.md,
    backgroundColor: appTheme.colors.surface,
  },
  summary: {
    flex: 1,
    gap: 2,
  },
});
