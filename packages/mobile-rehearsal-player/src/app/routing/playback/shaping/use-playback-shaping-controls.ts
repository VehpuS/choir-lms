import {
  getSourceCapabilities,
  isYouTubeSource,
  type PlayableItem,
} from '@org/audio-library-models';

import type { usePlaybackShaping } from '../../../library/playback/shaping/use-playback-shaping';
import { useRecordingActive } from '../../../library/recording/use-recording-active';
import { usePlayedYouTubeRate } from '../../../library/youtube/player/use-active-youtube-engine';
import {
  resolveShapingLockedReason,
  type PlaybackShapingControls,
} from './shaping-surface-model';

// Shaping changes can fail (for example the web pitch processor not loading);
// the setting stays recorded and the next load applies it.
const reportShapingFailure = (error: unknown) => {
  console.warn('Playback shaping could not be applied.', error);
};

/** Adapts the session hook's promise-returning setters to the surfaces' callbacks. */
export const usePlaybackShapingControls = (
  shaping: ReturnType<typeof usePlaybackShaping>,
  activeItem:
    | (Pick<PlayableItem, 'recordingId'> &
        Partial<Pick<PlayableItem, 'source'>>)
    | null = null,
): PlaybackShapingControls => {
  const isRecording = useRecordingActive();
  const playedYouTubeRate = usePlayedYouTubeRate();
  // A YouTube track's sound is out of reach, so its pitch cannot shift.
  const itemPitch = activeItem?.source
    ? getSourceCapabilities(activeItem.source).pitch
    : null;
  const itemBlocksPitch = itemPitch !== null && !itemPitch.supported;
  const lockedReason = resolveShapingLockedReason({ activeItem, isRecording });
  const isLocked = lockedReason !== null;

  return {
    ambient: shaping.ambient,
    canShapePitch: shaping.canShapePitch && !itemBlocksPitch,
    effective: shaping.effective,
    isItemTransformActive: shaping.isItemTransformActive,
    lockedReason,
    onReset: () => {
      if (isLocked) {
        return;
      }

      shaping.reset().catch(reportShapingFailure);
    },
    onSetPitchSemitones: (semitones) => {
      if (isLocked || itemBlocksPitch) {
        return;
      }

      shaping.setPitchSemitones(semitones).catch(reportShapingFailure);
    },
    pitchUnavailableReason:
      itemPitch && !itemPitch.supported ? (itemPitch.reason ?? null) : null,
    // YouTube offers set speeds only; the surfaces say which one plays.
    playedSpeedMultiplier:
      activeItem?.source && isYouTubeSource(activeItem.source)
        ? playedYouTubeRate
        : null,
    onSetSpeedMultiplier: (multiplier) => {
      if (isLocked) {
        return;
      }

      shaping.setSpeedMultiplier(multiplier).catch(reportShapingFailure);
    },
  };
};
