import {
  isCompositeSource,
  type PlayableItem,
  type WaveformPeaks,
} from '@org/audio-library-models';

import { useCompositeWaveform } from '../../library/composite/waveform/use-composite-waveform';
import { useWaveformPeaks } from '../../library/playback/waveform-peaks/use-waveform-peaks';

/**
 * The peaks to draw for an item's source. A track draws its file's peaks; a
 * composite, or a loop of one, has no file and draws the mix of its stems,
 * which follows the session mix and carries its own bar scale (`gain`).
 * `readPrepared` also draws a composite that is not playing, once every stem
 * has been prepared (composite-loops-and-markers 6.3).
 */
export const useItemWaveformPeaks = (
  source: PlayableItem['source'],
  options: { readPrepared?: boolean } = {},
): { peaks: WaveformPeaks | null; gain: number | undefined } => {
  const trackPeaks = useWaveformPeaks(source);
  const compositeWaveform = useCompositeWaveform(
    isCompositeSource(source) ? source.id : null,
    options,
  );

  return {
    peaks: compositeWaveform?.peaks ?? trackPeaks,
    gain: compositeWaveform?.gain,
  };
};
