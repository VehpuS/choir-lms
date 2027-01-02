import type {
  LibrarySheetMusic,
  SheetMusicSource,
} from '@org/audio-library-models';
import { ScrollView, StyleSheet } from 'react-native';

import { AppIcon } from '../../../components/app-icon';
import { darkScrollbarStyle } from '../../../components/dark-scrollbar';
import { appTheme } from '../../../utils/theme';
import {
  describeAlreadyAdded,
  findDuplicateSheetMusic,
} from '../manager/model';
import {
  describeSavedSheetMusic,
  type LibraryFilesPlacement,
} from '../saved/saved-sheet-music-folder';
import { AttachListRow } from './attach-list-row';

type LibraryScoreListProps = {
  /** What the track or composite has, so the same file is not added twice. */
  existingSources: readonly SheetMusicSource[];
  isDisabled: boolean;
  onPick: (score: LibrarySheetMusic) => void;
  placement: LibraryFilesPlacement;
  saved: readonly LibrarySheetMusic[];
};

const ICON_SIZE = 18;

/** The library's scores by name, each a tap away from the track. */
export const LibraryScoreList = ({
  existingSources,
  isDisabled,
  onPick,
  placement,
  saved,
}: LibraryScoreListProps) => {
  const byName = [...saved].sort((left, right) =>
    left.source.label.localeCompare(right.source.label, undefined, {
      numeric: true,
      sensitivity: 'base',
    }),
  );

  return (
    <ScrollView style={[darkScrollbarStyle, styles.list]}>
      {byName.map((item) => {
        const existing = findDuplicateSheetMusic(
          existingSources,
          item.source.location,
        );

        return (
          <AttachListRow
            key={item.id}
            detail={
              existing
                ? describeAlreadyAdded(existing)
                : describeSavedSheetMusic(item, placement)
            }
            disabled={existing !== undefined || isDisabled}
            leading={
              <AppIcon
                color={appTheme.colors.textFaint}
                name="sheet-music-outline"
                size={ICON_SIZE}
              />
            }
            name={item.source.label}
            onPress={() => onPick(item)}
            trailing={
              existing ? undefined : (
                <AppIcon
                  color={appTheme.colors.icon}
                  name="plus"
                  size={ICON_SIZE}
                />
              )
            }
          />
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
});
