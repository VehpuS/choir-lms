import {
  sheetMusicLocationKey,
  type SheetMusicSource,
} from '@org/audio-library-models';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import { BottomSheetSurface } from '../../components/bottom-sheet-surface';
import { useLibraryFilesConfirmationFlow } from '../../selection/use-library-files-confirmation-flow';
import { AddSheetMusicPanel } from './add-sheet-music-panel';
import {
  LIMIT_MESSAGE,
  hasReachedSheetMusicLimit,
  type LinkAddition,
} from './model';
import { SheetMusicRow } from './sheet-music-row';
import type { SheetMusicSearchSuggestion } from '../sheet-music-search-terms';
import { darkScrollbarStyle } from '../../../components/dark-scrollbar';

type SheetMusicManagerSheetProps = {
  canMutate: boolean;
  /** Overrides for a composite's combined list; a track's list needs none. */
  combined?: {
    /** The footer button: `Add sheet music to this composite`. */
    addLabel: string;
    /** Sources the composite can rename and remove (the others belong to a stem). */
    editableIds: ReadonlySet<string>;
    emptyMessage: string;
    limitMessage: string;
    /** How many sources the composite holds itself, for the per-record limit. */
    ownCount: number;
    useLines: ReadonlyMap<string, string>;
  };
  /** `Copy to library`, offered for a file the library does not have yet. */
  libraryCopies: {
    /** The files already saved, by `sheetMusicLocationKey`. */
    keys: ReadonlySet<string>;
    onCopy: (source: SheetMusicSource) => void;
  };
  onAddLink: (addition: LinkAddition) => Promise<boolean>;
  onChooseDevice?: () => void;
  onChooseDrive?: () => void;
  onChooseLibrary?: () => void;
  onClose: () => void;
  onOpenExternal: (url: string) => void;
  onOpenSource: (source: SheetMusicSource) => void;
  onRemove: (source: SheetMusicSource) => Promise<boolean>;
  onRename: (source: SheetMusicSource, label: string) => Promise<boolean>;
  onSaveToDrive?: (source: SheetMusicSource) => void;
  /** The track that owns the list (a loop or adjusted track opens its parent's). */
  ownerName: string;
  sources: readonly SheetMusicSource[];
  suggestedQuery: SheetMusicSearchSuggestion;
};

/** The `Sheet music` manager: the track's sources, `Add sheet music`, and the limit. */
export const SheetMusicManagerSheet = ({
  canMutate,
  combined,
  libraryCopies,
  onAddLink,
  onChooseDevice,
  onChooseDrive,
  onChooseLibrary,
  onClose,
  onOpenExternal,
  onOpenSource,
  onRemove,
  onRename,
  onSaveToDrive,
  ownerName,
  sources,
  suggestedQuery,
}: SheetMusicManagerSheetProps) => {
  const [isAdding, setIsAdding] = useState(false);
  const confirmation = useLibraryFilesConfirmationFlow();
  const isAtLimit = hasReachedSheetMusicLimit(
    combined?.ownCount ?? sources.length,
  );

  const requestRemove = (source: SheetMusicSource) => {
    confirmation.requestConfirmation({
      content: {
        confirmLabel: 'Remove',
        message: `The link to ${source.label} will be removed from ${ownerName}. The file itself is not deleted.`,
        title: 'Remove sheet music?',
      },
      onConfirm: async () => {
        await onRemove(source);
      },
    });
  };

  return (
    <BottomSheetSurface
      eyebrow="Sheet music"
      footer={
        isAdding ? undefined : (
          <>
            <OutlinedActionButton
              disabled={!canMutate || isAtLimit}
              icon="plus"
              label={combined?.addLabel ?? 'Add sheet music'}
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
      title={isAdding ? 'Add sheet music' : 'Sheet music'}
    >
      <Text style={styles.copy}>{`Sheet music for ${ownerName}`}</Text>
      {isAdding ? (
        <AddSheetMusicPanel
          existingSources={sources}
          onAddLink={async (addition) => {
            const wasAdded = await onAddLink(addition);

            if (wasAdded) {
              setIsAdding(false);
            }

            return wasAdded;
          }}
          onBack={() => {
            setIsAdding(false);
          }}
          onChooseDevice={onChooseDevice}
          onChooseDrive={onChooseDrive}
          onChooseLibrary={onChooseLibrary}
          onOpenExternal={onOpenExternal}
          suggestedQuery={suggestedQuery}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          style={[darkScrollbarStyle, styles.scroll]}
        >
          {sources.length === 0 ? (
            <Text style={styles.copy}>
              {combined?.emptyMessage ??
                'No sheet music yet. Add a score or a part for this track.'}
            </Text>
          ) : null}
          {sources.map((source) => (
            <SheetMusicRow
              canEdit={combined ? combined.editableIds.has(source.id) : true}
              disabled={!canMutate}
              isInLibrary={libraryCopies.keys.has(
                sheetMusicLocationKey(source.location),
              )}
              key={source.id}
              onAction={onOpenSource}
              onCopyToLibrary={libraryCopies.onCopy}
              onRemove={requestRemove}
              onRename={(row, label) => {
                void onRename(row, label);
              }}
              onSaveToDrive={onSaveToDrive}
              source={source}
              useLine={combined?.useLines.get(source.id)}
            />
          ))}
          {isAtLimit ? (
            <Text style={styles.copy}>
              {combined?.limitMessage ?? LIMIT_MESSAGE}
            </Text>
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
