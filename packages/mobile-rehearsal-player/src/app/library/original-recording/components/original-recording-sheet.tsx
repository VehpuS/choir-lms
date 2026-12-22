import {
  MAX_ORIGINAL_RECORDING_LINKS,
  type OriginalRecordingLink,
} from '@org/audio-library-models';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { darkScrollbarStyle } from '../../../components/dark-scrollbar';
import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import { BottomSheetSurface } from '../../components/bottom-sheet-surface';
import { useLibraryFilesConfirmationFlow } from '../../selection/use-library-files-confirmation-flow';
import type {
  OriginalLinkAddition,
  OriginalLinkAddStatus,
} from '../hooks/use-source-original-links';
import {
  ORIGINAL_RECORDING_EMPTY_MESSAGE,
  ORIGINAL_RECORDING_LIMIT_MESSAGE,
} from '../original-recording-model';
import { AddOriginalLinkPanel } from './add-original-link-panel';
import { OriginalRecordingRow } from './original-recording-row';

type OriginalRecordingSheetProps = {
  canMutate: boolean;
  links: readonly OriginalRecordingLink[];
  onAdd: (addition: OriginalLinkAddition) => Promise<OriginalLinkAddStatus>;
  onClose: () => void;
  onListen?: (link: OriginalRecordingLink) => void;
  onOpen: (link: OriginalRecordingLink) => void;
  onRemove: (link: OriginalRecordingLink) => Promise<boolean>;
  onRename: (link: OriginalRecordingLink, label: string) => Promise<boolean>;
  /** The track that owns the list (a loop or adjusted track opens its parent's). */
  ownerName: string;
};

/** The `Original recording` sheet: the track's links, `Add link`, and the limit. */
export const OriginalRecordingSheet = ({
  canMutate,
  links,
  onAdd,
  onClose,
  onListen,
  onOpen,
  onRemove,
  onRename,
  ownerName,
}: OriginalRecordingSheetProps) => {
  const [isAdding, setIsAdding] = useState(false);
  const confirmation = useLibraryFilesConfirmationFlow();
  const isAtLimit = links.length >= MAX_ORIGINAL_RECORDING_LINKS;

  const requestRemove = (link: OriginalRecordingLink) => {
    confirmation.requestConfirmation({
      content: {
        confirmLabel: 'Remove',
        message: `The link to ${link.label} will be removed from ${ownerName}.`,
        title: 'Remove link?',
      },
      onConfirm: async () => {
        await onRemove(link);
      },
    });
  };

  return (
    <BottomSheetSurface
      eyebrow="Original recording"
      footer={
        isAdding ? undefined : (
          <>
            <OutlinedActionButton
              disabled={!canMutate || isAtLimit}
              icon="plus"
              label="Add link"
              onPress={() => {
                setIsAdding(true);
              }}
              variant="accent"
            />
            <OutlinedActionButton label="Done" onPress={onClose} />
          </>
        )
      }
      isVisible={true}
      onClose={isAdding ? () => setIsAdding(false) : onClose}
      title={isAdding ? 'Add link' : 'Original recording'}
    >
      <Text style={styles.copy}>{`Links for ${ownerName}`}</Text>
      {isAdding ? (
        <AddOriginalLinkPanel
          onAdd={async (addition) => {
            const status = await onAdd(addition);

            if (status === 'added') {
              setIsAdding(false);
            }

            return status;
          }}
          onBack={() => {
            setIsAdding(false);
          }}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          style={[darkScrollbarStyle, styles.scroll]}
        >
          {links.length === 0 ? (
            <Text style={styles.copy}>{ORIGINAL_RECORDING_EMPTY_MESSAGE}</Text>
          ) : null}
          {links.map((link) => (
            <OriginalRecordingRow
              disabled={!canMutate}
              key={link.id}
              link={link}
              onListen={onListen}
              onOpen={onOpen}
              onRemove={requestRemove}
              onRename={(row, label) => {
                void onRename(row, label);
              }}
            />
          ))}
          {isAtLimit ? (
            <Text style={styles.copy}>{ORIGINAL_RECORDING_LIMIT_MESSAGE}</Text>
          ) : null}
        </ScrollView>
      )}
      {confirmation.confirmationDialog}
    </BottomSheetSurface>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: appTheme.space.sm,
  },
  copy: {
    ...appTheme.type.body,
    color: appTheme.colors.textMuted,
    lineHeight: 20,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
});
