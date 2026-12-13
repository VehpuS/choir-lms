import { BottomSheetSurface } from '../bottom-sheet-surface';
import {
  FolderItemPickerPanel,
  type FolderItemPickerPanelProps,
} from './picker/item-picker-panel';

export type FolderItemPickerSheetProps<Item> = Omit<
  FolderItemPickerPanelProps<Item>,
  'onCancel'
> & {
  eyebrow?: string;
  isVisible: boolean;
  onClose: () => void;
  title: string;
};

/** An item picker in a fixed-height bottom sheet; the caller closes it after a pick. */
export const FolderItemPickerSheet = <Item,>({
  eyebrow,
  isVisible,
  onClose,
  title,
  ...panel
}: FolderItemPickerSheetProps<Item>) => (
  <BottomSheetSurface
    eyebrow={eyebrow}
    isVisible={isVisible}
    onClose={onClose}
    size="tall"
    title={title}
  >
    <FolderItemPickerPanel {...panel} onCancel={onClose} />
  </BottomSheetSurface>
);
