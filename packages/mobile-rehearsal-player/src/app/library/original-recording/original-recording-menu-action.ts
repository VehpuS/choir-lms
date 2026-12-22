import type { OptionsMenuAction } from '../components/options-menu-sheet/model';
import {
  ORIGINAL_RECORDING_LABEL,
  requestSavedItemAction,
} from '../components/saved-item-menu/saved-item-requests';

/** What a Library menu needs to offer original-recording links for one item. */
export type OriginalRecordingMenuState = {
  /** Opens the links sheet for the item (its owning track's links). */
  onOpenOriginalRecording: () => void;
};

/** The `Original recording` action of a saved-item menu, after `Sheet music`. */
export const resolveOriginalRecordingMenuActions = (
  originalRecording: OriginalRecordingMenuState | undefined,
  idPrefix: string,
): OptionsMenuAction[] => {
  if (!originalRecording) {
    return [];
  }

  return [
    {
      id: `${idPrefix}:original-recording`,
      label: ORIGINAL_RECORDING_LABEL,
      onPress: originalRecording.onOpenOriginalRecording,
      tone: 'secondary',
    },
  ];
};

/** Menu state for a track (by source id) or a loop (by loop id). */
export const createOriginalRecordingMenuState = (options: {
  id: string;
  kind: 'loop' | 'track';
}): OriginalRecordingMenuState => ({
  onOpenOriginalRecording: () => {
    requestSavedItemAction({
      action: 'original-recording',
      id: options.id,
      kind: options.kind,
    });
  },
});
