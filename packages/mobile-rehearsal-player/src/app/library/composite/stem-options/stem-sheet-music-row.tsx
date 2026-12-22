import {
  MenuGroup,
  MenuRow,
} from '../../components/options-menu-sheet/menu-group';
import type { StemSheetMusicModel } from './stem-options-model';

/**
 * The stem options sheet's sheet music row (stem-sheet-music-shortcut): `View
 * sheet music` with the file's name for one file, `Sheet music (N)` for
 * several. Nothing when the stem's track has none.
 */
export const StemSheetMusicRow = ({
  onOpen,
  row,
}: {
  onOpen: (row: StemSheetMusicModel) => void;
  row: StemSheetMusicModel | null;
}) =>
  row ? (
    <MenuGroup>
      <MenuRow
        accessibilityLabel={
          row.kind === 'one' ? `${row.label}, ${row.fileLabel}` : row.label
        }
        label={row.label}
        meta={row.kind === 'one' ? row.fileLabel : undefined}
        onPress={() => onOpen(row)}
      />
    </MenuGroup>
  ) : null;
