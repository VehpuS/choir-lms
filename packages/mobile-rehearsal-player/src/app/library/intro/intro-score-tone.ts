import {
  suggestIntroTone,
  type SheetMusicSource,
} from '@org/audio-library-models';

import type { MyPartsPreferences } from '../sheet-music/my-parts/my-parts-model';
import { resolveScoreMusicXml } from '../sheet-music/renderers/score-music-xml';
import type { SheetMusicLoader } from '../sheet-music/sheet-music-loader';

/** The starting note a track's score suggests, and the line that names it. */
export type IntroScoreTone = { label: string; midi: number };

/**
 * The attached files a starting note can be read from, MusicXML before MIDI
 * (a MIDI file's staves are only an approximation), in the list's order.
 */
export const pickToneScores = (
  sources: readonly SheetMusicSource[],
): SheetMusicSource[] => {
  return [
    ...sources.filter(({ format }) => format === 'musicxml'),
    ...sources.filter(({ format }) => format === 'midi'),
  ];
};

/** The user's parts in their order, then the part they opened last. */
export const partPreferencesOf = ({
  latestPart,
  parts,
}: MyPartsPreferences): string[] => {
  return latestPart && !parts.includes(latestPart)
    ? [...parts, latestPart]
    : parts;
};

export const describeScoreTone = (partName: string) => {
  return `${partName}'s first note in the score`;
};

type FindIntroScoreToneOptions = {
  loader: SheetMusicLoader;
  partPreferences: readonly string[];
  signal?: AbortSignal;
  sources: readonly SheetMusicSource[];
};

/**
 * Reads the first note of the user's part (or the top part) from the track's
 * first score that has one (track-lead-in Decision 6). Null when no attached
 * score can be read or none has a pitched note. Never throws.
 */
export const findIntroScoreTone = async ({
  loader,
  partPreferences,
  signal,
  sources,
}: FindIntroScoreToneOptions): Promise<IntroScoreTone | null> => {
  for (const source of pickToneScores(sources)) {
    const loaded = await loader.load(source, { signal });

    if (signal?.aborted) {
      return null;
    }

    if (loaded.status !== 'loaded' || loaded.format === 'pdf') {
      continue;
    }

    const score = await resolveScoreMusicXml({
      bytes: loaded.bytes,
      format: loaded.format,
      isCompressed: loaded.isCompressed,
    }).catch(() => null);
    const suggestion = score
      ? suggestIntroTone(score.musicXml, partPreferences)
      : null;

    if (suggestion) {
      return {
        label: describeScoreTone(suggestion.part.name),
        midi: suggestion.midi,
      };
    }
  }

  return null;
};
