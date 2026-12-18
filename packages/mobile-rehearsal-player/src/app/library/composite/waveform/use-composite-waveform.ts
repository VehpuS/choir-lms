import { useEffect, useMemo, useState } from 'react';

import { resolveStemGains } from '@org/audio-mixing';

import {
  preparedKeyFor,
  stemContentSource,
} from '../loading/create-stem-loader';
import { getLibraryTrack } from '../library-tracks';
import { useOptionalSessionMix } from '../mix/session-mix-store';
import { useActiveCompositeEngine } from '../playback/use-active-composite';
import { getPreparedStemStore } from '../prepared/prepared-stem-instance';
import { useComposites } from '../store/composite-store-instance';
import {
  combineCompositeWaveform,
  layCompleteCompositeStemPeaks,
  type CompositeWaveform,
  type LaidStemPeaks,
} from './composite-waveform';

type UseCompositeWaveformOptions = {
  /**
   * Also draw a composite that is not playing, from stems prepared earlier,
   * when every stem has been prepared (the loop editor).
   */
  readPrepared?: boolean;
};

/**
 * The waveform of the composite that is playing, following its session mix.
 * The stems' peaks are read from the prepared store once an engine is active
 * (every stem is prepared by then) and laid out once; a mix change only
 * recombines them. Null until then, and for a composite that is not playing,
 * unless `readPrepared` finds every stem prepared.
 */
export const useCompositeWaveform = (
  compositeId: string | null,
  options: UseCompositeWaveformOptions = {},
): CompositeWaveform | null => {
  const composite = useComposites().find((item) => item.id === compositeId);
  const engine = useActiveCompositeEngine();
  const session = useOptionalSessionMix(composite);
  const [laid, setLaid] = useState<LaidStemPeaks | null>(null);
  const stems = composite?.stems;
  const id = composite?.id;
  const isLoaded = engine !== null;
  const readPrepared = options.readPrepared ?? false;

  useEffect(() => {
    if (!id || !stems || (!isLoaded && !readPrepared)) {
      setLaid(null);

      return undefined;
    }

    let isCurrent = true;
    const store = getPreparedStemStore();

    // A stem with nothing to play (its track or recording is gone) is never
    // prepared, so it does not hold back the drawing of the rest.
    const playableStems = stems.flatMap((stem) => {
      const source = stemContentSource(stem, getLibraryTrack);

      return source ? [{ stem, source }] : [];
    });

    void Promise.all(
      playableStems.map(async ({ stem, source }) => {
        const peaks = await store
          .getPeaks(preparedKeyFor(id, stem.id, source))
          .catch(() => null);

        return { stemId: stem.id, offsetMs: stem.offsetMs, peaks };
      }),
    ).then((withPeaks) => {
      if (isCurrent) {
        setLaid(
          layCompleteCompositeStemPeaks(withPeaks, { isPlaying: isLoaded }),
        );
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [id, isLoaded, readPrepared, stems]);

  return useMemo(() => {
    if (!laid || !composite || !session) {
      return null;
    }

    return combineCompositeWaveform(
      laid,
      resolveStemGains(composite.stems, session.mix),
    );
  }, [composite, laid, session]);
};
