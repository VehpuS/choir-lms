import {
  getSourceCapabilities,
  type PlayableItem,
} from '@org/audio-library-models';

import {
  useHasLyrics,
  useIsPlayableItemSaved,
} from '../../../library/components/saved-item-menu/saved-item-availability-context';
import {
  ADD_MARKER_HERE_LABEL,
  requestSavedItemAction,
  resolveSavedItemShortcuts,
} from '../../../library/components/saved-item-menu/saved-item-requests';
import { RECORDINGS_MENU_LABEL } from '../../../library/recording/recordings-panel-model';
import { useRecordingsMenuCount } from '../../../library/recording/use-recordings-menu-count';
import { requestLoopBuilder } from '../../../library/loops/utils/loop-builder-request';
import {
  isCompositeOwnedItem,
  resolveNowPlayingAddMarkerRequest,
  resolveNowPlayingMakeLoopRequest,
} from './now-playing-menu-model';
import { hasOwnIntro } from '../../../library/intro/lead-in/intro-lookup-store';

/**
 * The playback overflow's actions: the Library's item actions, `Make loop`
 * from the playhead in place of the plain one (task 8.26), and `Add marker
 * here` right after `Markers`, ahead of the loop and removal actions.
 */
export const useNowPlayingMenuActions = (options: {
  activePlayableItem: PlayableItem;
  closeMenu: () => void;
  playbackPositionSeconds: number;
}) => {
  const { activePlayableItem, closeMenu } = options;
  const makeLoopRequest = resolveNowPlayingMakeLoopRequest({
    activePlayableItem,
    playbackPositionSeconds: options.playbackPositionSeconds,
  });
  const isSaved = useIsPlayableItemSaved(activePlayableItem);
  const addMarkerRequest = resolveNowPlayingAddMarkerRequest({
    activePlayableItem,
    isSaved,
  });
  const hasLyrics = useHasLyrics(activePlayableItem);
  const recordingsCount = useRecordingsMenuCount(activePlayableItem);
  // A YouTube track cannot be recorded over, so it has no `Recordings` (design 8).
  const canRecord = getSourceCapabilities(activePlayableItem.source).recording
    .supported;

  return [
    ...(makeLoopRequest
      ? [
          {
            id: 'make-loop',
            label: 'Make loop',
            onPress: () => {
              closeMenu();
              requestLoopBuilder(makeLoopRequest);
            },
          },
        ]
      : []),
    ...resolveSavedItemShortcuts({
      hasIntro: hasOwnIntro(activePlayableItem),
      hasLyrics,
      isSaved,
      item: activePlayableItem,
    })
      .filter(({ id }) => !(makeLoopRequest && id === 'make-loop'))
      // A recording plays in the loop it was made on, which is locked, and has
      // no tags of its own to edit.
      .filter(
        ({ id }) =>
          !(
            activePlayableItem.recordingId &&
            (id === 'edit-loop' || id === 'edit-tags')
          ),
      )
      .flatMap((shortcut) => {
        const action = {
          id: shortcut.id,
          label: shortcut.label,
          onPress: () => {
            closeMenu();
            requestSavedItemAction(
              // A playing recording adds itself, not the track or loop under it.
              shortcut.id === 'add-to-playlist' &&
                activePlayableItem.recordingId
                ? {
                    action: 'add-recording-to-playlist',
                    id: activePlayableItem.recordingId,
                    kind: 'track',
                  }
                : shortcut.request,
            );
          },
          tone: shortcut.tone,
        };

        if (shortcut.id !== 'markers' || !addMarkerRequest) {
          return [action];
        }

        const recordingsAction = {
          id: 'recordings',
          label: RECORDINGS_MENU_LABEL,
          meta: recordingsCount,
          onPress: () => {
            closeMenu();
            requestSavedItemAction({
              ...addMarkerRequest,
              action: 'recordings',
            });
          },
          tone: undefined,
        };

        return [
          action,
          {
            id: 'add-marker-here',
            label: ADD_MARKER_HERE_LABEL,
            onPress: () => {
              closeMenu();
              requestSavedItemAction(addMarkerRequest);
            },
            tone: undefined,
          },
          // A composite's loop records under its stems, and a YouTube track
          // cannot be recorded over (design 8).
          ...(isCompositeOwnedItem(activePlayableItem) || !canRecord
            ? []
            : [recordingsAction]),
        ];
      }),
  ];
};
