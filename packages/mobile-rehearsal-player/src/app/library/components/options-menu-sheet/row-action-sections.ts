import type { OptionsMenuAction } from './model';

export type RowActionSection = 'destructive' | 'organize' | 'rehearsal';

/**
 * Shared rehearsal/organize/destructive grouping for the saved-item row
 * vocabulary that recurs across Files, the dedicated Tracks view, and the
 * dedicated Loops view (all three ultimately surface the same
 * `resolveSavedTrackRowActions`/`resolveSavedLoopRowActions` labels, plus
 * the Files-only file-link actions). Keeping this map in one place lets
 * every surface render the same section dividers for the same labels.
 */
const ROW_ACTION_SECTION_BY_LABEL = new Map<string, RowActionSection>([
  ['Play next', 'rehearsal'],
  ['Add to queue', 'rehearsal'],
  ['Add to playlist', 'rehearsal'],
  ['Playlists unavailable', 'rehearsal'],
  ['Updating playlist…', 'rehearsal'],
  ['Add items', 'rehearsal'],
  ['Make loop', 'rehearsal'],
  ['Preparing loop…', 'rehearsal'],
  ['Edit loop', 'rehearsal'],
  ['Editing…', 'rehearsal'],
  ['View track loops', 'rehearsal'],
  ['Reconnect', 'organize'],
  ['Show in Add', 'organize'],
  ['Open in Google Drive', 'organize'],
  ['Get access…', 'organize'],
  ['Checking Drive…', 'organize'],
  ['Create a copy', 'organize'],
  ['Edit tags', 'organize'],
  ['Lyrics', 'organize'],
  ['Edit lyrics', 'organize'],
  ['Sheet music', 'organize'],
  ['Original recording', 'organize'],
  ['Markers', 'organize'],
  ['Add lead-in', 'organize'],
  ['Edit lead-in', 'organize'],
  ['Share…', 'organize'],
  ['Rename', 'organize'],
  ['Rename playlist', 'organize'],
  ['Move to folder', 'organize'],
  ['Copy to library', 'organize'],
  ['Keep offline', 'organize'],
  ['Remove from offline', 'organize'],
  ['Delete from folder', 'destructive'],
  ['Remove from library', 'destructive'],
  ['Remove', 'destructive'],
  ['Removing…', 'destructive'],
]);

export const getRowActionSection = (
  label: string,
): RowActionSection | undefined => {
  return ROW_ACTION_SECTION_BY_LABEL.get(label);
};

export const attachRowActionSections = (
  actions: OptionsMenuAction[],
): OptionsMenuAction[] => {
  return actions.map((action) => {
    return {
      ...action,
      section: getRowActionSection(action.label),
    };
  });
};
