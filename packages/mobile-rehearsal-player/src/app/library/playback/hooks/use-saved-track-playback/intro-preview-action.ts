import type { ItemIntro, PlayableItem } from '@org/audio-library-models';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';

import { requestIntroPreview } from '../../../intro/lead-in/intro-preview';
import type { ActivePlaylistContext } from '../../../playlists/utils/playlist-session-mode';
import type { PlaylistPlaybackSession } from '../../../playlists/utils/saved-playlist-playback-view-model';
import { getPlaybackShapingSession } from '../../shaping';
import type { SavedTrackPlaybackController } from '../../utils/saved-track-playback-controller';
import {
  createSavedTrackPlaybackRuntimeIssue,
  type SavedTrackPlaybackIssue,
} from '../../utils/saved-track-playback-view-model';

type StartIntroPreviewOptions = {
  activePlayableItemRef: MutableRefObject<PlayableItem | null>;
  activePlaylistContextRef: MutableRefObject<ActivePlaylistContext | null>;
  intro: ItemIntro;
  item: PlayableItem;
  playbackController: SavedTrackPlaybackController;
  setActivePlaylistSession: Dispatch<
    SetStateAction<PlaylistPlaybackSession | null>
  >;
  setIsPreparing: (isPreparing: boolean) => void;
  setIssue: Dispatch<SetStateAction<SavedTrackPlaybackIssue | null>>;
};

/**
 * The `Intro` sheet's `Preview` (track-lead-in 4.3): loads the item from its
 * start and plays the last bar of the edited intro into the music. Like a
 * standalone play it leaves any queue; it keeps the speed and pitch when the
 * item is already the one playing, so a preview at 0.80× sounds at 0.80×.
 */
export const startIntroPreview = async (options: StartIntroPreviewOptions) => {
  const { item, playbackController } = options;

  options.setIssue(null);

  if (!playbackController.canLoadPlayableItem(item)) {
    return;
  }

  options.activePlaylistContextRef.current = null;
  options.setActivePlaylistSession(null);

  if (options.activePlayableItemRef.current?.id !== item.id) {
    getPlaybackShapingSession().startNewPlayback();
  }

  requestIntroPreview(item.id, options.intro);
  options.setIsPreparing(true);

  try {
    await playbackController.loadPlayableItem(item, 'start');
  } catch (error) {
    options.setIssue(createSavedTrackPlaybackRuntimeIssue(item, error));
  } finally {
    options.setIsPreparing(false);
  }
};
