import type {
  LibrarySheetMusic,
  SheetMusicSource,
} from '@org/audio-library-models';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import { BottomSheetSurface } from '../../components/bottom-sheet-surface';
import {
  describeAlreadyAdded,
  findDuplicateSheetMusic,
} from '../manager/model';
import type { LibraryFilesPlacement } from '../saved/saved-sheet-music-folder';
import { LibraryScoreList } from './library-score-list';

type LibraryScorePickerSheetProps = {
  /** What the track or composite has, so the same file is not added twice. */
  existingSources: readonly SheetMusicSource[];
  onClose: () => void;
  /** Adds the score; false when it could not be saved, which the sheet says. */
  onPick: (source: SheetMusicSource) => Promise<boolean>;
  ownerName: string;
  placement: LibraryFilesPlacement;
  saved: readonly LibrarySheetMusic[];
};

const NOTE =
  'The track gets its own link to the same file, with this score’s parts and page layout.';
const FAILED_MESSAGE = 'The sheet music could not be added. Try again.';

/** `From your library`: a track or composite gets a link to a saved score. */
export const LibraryScorePickerSheet = ({
  existingSources,
  onClose,
  onPick,
  ownerName,
  placement,
  saved,
}: LibraryScorePickerSheetProps) => {
  const [hasFailed, setHasFailed] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const pick = async ({ source }: LibrarySheetMusic) => {
    setIsAdding(true);

    // The sheet closes with the addition, so only a failure comes back here.
    if (!(await onPick(source).catch(() => false))) {
      setIsAdding(false);
      setHasFailed(true);
    }
  };

  return (
    <BottomSheetSurface
      eyebrow="Add sheet music"
      footer={
        <>
          {hasFailed ? (
            <Text style={styles.error}>{FAILED_MESSAGE}</Text>
          ) : null}
          <OutlinedActionButton label="Back" onPress={onClose} />
        </>
      }
      isVisible
      onClose={onClose}
      size="tall"
      title="From your library"
    >
      <View style={styles.body}>
        <Text
          style={styles.note}
        >{`Sheet music for ${ownerName}. ${NOTE}`}</Text>
        <LibraryScoreList
          existingSources={existingSources}
          isDisabled={isAdding}
          onPick={(score) => {
            void pick(score);
          }}
          placement={placement}
          saved={saved}
        />
      </View>
    </BottomSheetSurface>
  );
};

const styles = StyleSheet.create({
  body: {
    flex: 1,
    minHeight: 0,
    gap: appTheme.space.sm,
  },
  error: {
    ...appTheme.type.body,
    color: appTheme.colors.danger,
  },
  note: {
    ...appTheme.type.body,
    color: appTheme.colors.textMuted,
  },
});
