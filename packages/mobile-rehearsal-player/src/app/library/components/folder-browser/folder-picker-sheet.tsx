import { BottomSheetSurface } from '../bottom-sheet-surface';
import {
  FolderPickerPanel,
  type FolderPickerPanelProps,
} from './picker/folder-picker-panel';

export type FolderPickerSheetProps<Item> = Omit<
  FolderPickerPanelProps<Item>,
  'onCancel'
> & {
  eyebrow?: string;
  isVisible: boolean;
  onClose: () => void;
  title: string;
};

/**
 * A folder picker in a bottom sheet of one fixed height (design Decision 4):
 * navigating never moves or resizes the sheet or its pinned actions. It closes
 * itself after a successful choose.
 */
export const FolderPickerSheet = <Item,>({
  eyebrow,
  isVisible,
  onChosen,
  onClose,
  title,
  ...panel
}: FolderPickerSheetProps<Item>) => (
  <BottomSheetSurface
    eyebrow={eyebrow}
    isVisible={isVisible}
    onClose={onClose}
    size="tall"
    title={title}
  >
    <FolderPickerPanel
      {...panel}
      onCancel={onClose}
      onChosen={(path) => {
        onChosen?.(path);
        onClose();
      }}
    />
  </BottomSheetSurface>
);
