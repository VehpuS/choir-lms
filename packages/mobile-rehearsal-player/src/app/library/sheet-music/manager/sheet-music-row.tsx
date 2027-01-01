import type { SheetMusicSource } from '@org/audio-library-models';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { OverflowMenuTrigger } from '../../../components/overflow-menu-trigger';
import { appTheme } from '../../../utils/theme';
import { OptionsMenuSheet } from '../../components/options-menu-sheet';
import { describeSheetMusicRow } from './model';

const IN_LIBRARY_LABEL = 'Also in your library';

type SheetMusicRowProps = {
  /** A composite's file that a stem links: renamed and removed on that track, not here. */
  canEdit?: boolean;
  disabled: boolean;
  /** The library has this file as sheet music of its own. */
  isInLibrary: boolean;
  onCopyToLibrary: (source: SheetMusicSource) => void;
  onAction: (source: SheetMusicSource) => void;
  onRemove: (source: SheetMusicSource) => void;
  onRename: (source: SheetMusicSource, label: string) => void;
  /** Offered for a link, where the browser may not let the app read the file. */
  onSaveToDrive?: (source: SheetMusicSource) => void;
  source: SheetMusicSource;
  /** Who uses the file (a composite's combined list), under the format. */
  useLine?: string;
};

/** One source in the manager: its label and format, `View` (or open), rename, remove. */
export const SheetMusicRow = ({
  canEdit = true,
  disabled,
  isInLibrary,
  onAction,
  onCopyToLibrary,
  onRemove,
  onRename,
  onSaveToDrive,
  source,
  useLine,
}: SheetMusicRowProps) => {
  const [draftLabel, setDraftLabel] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const row = describeSheetMusicRow(source);

  if (draftLabel !== null) {
    return (
      <View style={styles.row}>
        <TextInput
          accessibilityLabel={`Label for ${source.label}`}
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
              onRename(source, draftLabel);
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
    ...(isInLibrary
      ? []
      : [
          {
            id: 'copy-to-library',
            label: 'Copy to library',
            onPress: () => {
              closeMenu();
              onCopyToLibrary(source);
            },
          },
        ]),
    ...(onSaveToDrive && source.location.kind === 'url'
      ? [
          {
            id: 'save-to-drive',
            label: 'Save to Drive',
            onPress: () => {
              closeMenu();
              onSaveToDrive(source);
            },
          },
        ]
      : []),
    ...(canEdit
      ? [
          {
            id: 'rename',
            label: 'Rename',
            onPress: () => {
              closeMenu();
              setDraftLabel(source.label);
            },
          },
          {
            id: 'remove',
            label: 'Remove',
            onPress: () => {
              closeMenu();
              onRemove(source);
            },
            tone: 'destructive' as const,
          },
        ]
      : []),
  ];

  return (
    <View style={styles.row}>
      <View style={styles.main}>
        <View style={styles.summary}>
          <Text numberOfLines={2} style={styles.label}>
            {source.label}
          </Text>
          <Text style={styles.detail}>
            {isInLibrary ? `${row.detail} · ${IN_LIBRARY_LABEL}` : row.detail}
          </Text>
          {useLine ? <Text style={styles.detail}>{useLine}</Text> : null}
          {row.hint ? <Text style={styles.detail}>{row.hint}</Text> : null}
        </View>
        <OutlinedActionButton
          label={row.actionLabel}
          onPress={() => {
            onAction(source);
          }}
          variant="accent"
        />
        {menuActions.length > 0 ? (
          <OverflowMenuTrigger
            accessibilityLabel={`${source.label} options`}
            disabled={disabled}
            onPress={() => {
              setIsMenuOpen(true);
            }}
            style={styles.overflowTrigger}
          />
        ) : null}
      </View>
      <OptionsMenuSheet
        actions={menuActions}
        isVisible={isMenuOpen}
        onClose={closeMenu}
        title={source.label}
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
  row: {
    gap: appTheme.space.xs,
    padding: appTheme.space.sm,
    borderWidth: 1,
    borderColor: appTheme.colors.borderChip,
    borderRadius: appTheme.radius.md,
    backgroundColor: appTheme.colors.surface,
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
  summary: {
    flex: 1,
    gap: 2,
  },
});
