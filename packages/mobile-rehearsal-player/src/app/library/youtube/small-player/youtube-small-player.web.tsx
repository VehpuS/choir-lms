import { isYouTubeSource } from '@org/audio-library-models';
import { StyleSheet, View } from 'react-native';

import { BodyPortal } from '../../../components/body-portal';
import {
  FLOATING_VIDEO_MARGIN,
  type VideoSurfaceKind,
} from '../../../components/floating-video/floating-video-model';
import {
  getTopVideoSurface,
  setFloatingVideoWanted,
  useFloatingVideo,
  type FloatingVideoState,
} from '../../../components/floating-video/floating-video-store';
import { useVideoRoomAboveSheet } from '../../../components/floating-video/use-video-surface';
import { SafeAreaFrame } from '../../../components/safe-area-frame';
import { SIDE_SHEET_WIDTH } from '../../components/modal-surface-base/model';
import { useActiveYouTubeEngine } from '../player/use-active-youtube-engine';
import { YOUTUBE_CLAIM_PRIORITY } from '../player/youtube-player-placement';
import { OVER_MODALS_LAYER } from '../player/youtube-player-surface';
import { DraggableSmallPlayer } from './draggable-small-player';
import { SmallPlayerFrame } from './small-player-frame';
import { resolveSmallPlayerMode } from './small-player-model';
import { usePopoverPlace } from './use-popover-place';
import { WaitingClaim } from './slotless-claims';
import type { YouTubeSmallPlayerProps } from './youtube-small-player';

/** Over the shell's own overlays (Settings, Offline files), under its dock. */
const CORNER_LAYER = 50;

const selectPopover = (state: FloatingVideoState) => {
  const top = getTopVideoSurface(state);

  return top?.kind === 'popover' ? top : null;
};

const selectSurfaceKind = ({ surfaces }: FloatingVideoState) => {
  const kinds = surfaces
    .map(({ kind }) => kind)
    .filter(
      (kind): kind is Exclude<VideoSurfaceKind, 'popover'> =>
        kind !== 'popover',
    );

  return kinds[kinds.length - 1] ?? null;
};

const close = () => setFloatingVideoWanted(false);

/**
 * The small YouTube player (youtube-small-player): in the corner of the shell
 * when the playback screen is minimized, and clear of whatever opens. It goes
 * inside the shell's content, whose corner it sits in; over sheets and viewers
 * it draws itself above them.
 */
export const YouTubeSmallPlayer = ({
  hasOwnSlot,
  item,
  onOpenFullPlayer,
}: YouTubeSmallPlayerProps) => {
  const { issue } = useActiveYouTubeEngine();
  const isWanted = useFloatingVideo((state) => state.isWanted);
  const surface = useFloatingVideo(selectSurfaceKind);
  const popover = useFloatingVideo(selectPopover);
  const roomAboveSheet = useVideoRoomAboveSheet();
  const mode = resolveSmallPlayerMode({
    hasOwnSlot,
    isWanted,
    roomAboveSheet,
    surface,
  });
  const { areaRef, place } = usePopoverPlace({
    hasStrip: mode !== 'none',
    popover,
  });

  if (!item || !isYouTubeSource(item.source) || issue?.kind === 'unavailable') {
    return null;
  }

  const buttons = { onClose: close, onOpenFullPlayer };
  const overlay = {
    ...buttons,
    isOverModals: true,
    priority: YOUTUBE_CLAIM_PRIORITY.overlay,
  };
  const popoverArea = popover ? (
    <BodyPortal layer={OVER_MODALS_LAYER}>
      <SafeAreaFrame>
        <View pointerEvents="none" ref={areaRef} style={styles.fill} />
      </SafeAreaFrame>
    </BodyPortal>
  ) : null;

  if (place === 'wait' || (place !== 'stay' && !isWanted)) {
    return (
      <>
        {popoverArea}
        <WaitingClaim />
      </>
    );
  }

  if (place !== 'stay') {
    return (
      <>
        {popoverArea}
        <BodyPortal key="beside-popover" layer={OVER_MODALS_LAYER}>
          <SmallPlayerFrame
            {...overlay}
            style={[styles.fixed, { left: place.left, top: place.top }]}
          />
        </BodyPortal>
      </>
    );
  }

  if (mode === 'wait') {
    return <WaitingClaim />;
  }

  return (
    <>
      {popoverArea}
      {mode === 'corner' ? (
        <View pointerEvents="box-none" style={styles.corner}>
          <DraggableSmallPlayer
            {...buttons}
            place="corner"
            priority={YOUTUBE_CLAIM_PRIORITY.minimized}
          />
        </View>
      ) : null}
      {mode === 'above-sheet' || mode === 'beside-sheet' ? (
        <BodyPortal key={mode} layer={OVER_MODALS_LAYER}>
          <SafeAreaFrame>
            <View
              pointerEvents="box-none"
              style={[
                styles.clearOfSheet,
                mode === 'beside-sheet' ? styles.besideSheet : null,
              ]}
            >
              <SmallPlayerFrame {...overlay} />
            </View>
          </SafeAreaFrame>
        </BodyPortal>
      ) : null}
      {mode === 'window' || mode === 'window-top' ? (
        <BodyPortal key={mode} layer={OVER_MODALS_LAYER}>
          <SafeAreaFrame>
            <DraggableSmallPlayer
              {...overlay}
              place="window"
              startsAtTop={mode === 'window-top'}
            />
          </SafeAreaFrame>
        </BodyPortal>
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  corner: { ...StyleSheet.absoluteFillObject, zIndex: CORNER_LAYER },
  clearOfSheet: {
    alignItems: 'center',
    flex: 1,
    paddingTop: FLOATING_VIDEO_MARGIN,
  },
  besideSheet: { justifyContent: 'center', marginRight: SIDE_SHEET_WIDTH },
  fill: { flex: 1 },
  fixed: { position: 'absolute' },
});
