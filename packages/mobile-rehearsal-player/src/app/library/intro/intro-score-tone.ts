import {
  extractMusicXmlTempo,
  suggestIntroTone,
  type IntroTempoCandidate,
  type SheetMusicSource,
} from '@org/audio-library-models';

import type { MyPartsPreferences } from '../sheet-music/my-parts/my-parts-model';
import { resolveScoreMusicXml } from '../sheet-music/renderers/score-music-xml';
import type { SheetMusicLoader } from '../sheet-music/sheet-music-loader';

/** The starting note a track's score suggests, and the line that names it. */
export type IntroScoreTone = { label: string; midi: number };

/** What the `Intro` sheet reads from a track's scores. */
export type IntroScoreFacts = {
  /** The opening tempo of each kind of file that has one: MusicXML, MIDI. */
  tempos: IntroTempoCandidate[];
  tone: IntroScoreTone | null;
};

const NO_FACTS: IntroScoreFacts = { tempos: [], tone: null };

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

// A MIDI file's tempo is read from its own events, not from the staves it is
// converted to, so the converter's defaults are never taken for the score's.
const readFileTempo = async (
  bytes: Uint8Array,
  format: 'midi' | 'musicxml',
  musicXml: string | undefined,
): Promise<IntroTempoCandidate | null> => {
  if (format === 'musicxml') {
    return musicXml ? extractMusicXmlTempo(musicXml) : null;
  }

  const { extractMidiTempo } = await import('@org/midi-notation');

  return extractMidiTempo(bytes);
};

/**
 * Reads the track's scores, MusicXML first (track-lead-in Decisions 5 and 6):
 * the first note of the user's part (or the top part) from the first score
 * that has one, and the opening tempo of the first file of each kind that has
 * one. Nothing is found when no attached score can be read. Never throws.
 */
export const findIntroScoreFacts = async ({
  loader,
  partPreferences,
  signal,
  sources,
}: FindIntroScoreToneOptions): Promise<IntroScoreFacts> => {
  const facts: IntroScoreFacts = { tempos: [], tone: null };

  for (const source of pickToneScores(sources)) {
    const loaded = await loader.load(source, { signal });

    if (signal?.aborted) {
      return NO_FACTS;
    }

    if (loaded.status !== 'loaded' || loaded.format === 'pdf') {
      continue;
    }

    const { bytes, format } = loaded;
    const score = await resolveScoreMusicXml({
      bytes,
      format,
      isCompressed: loaded.isCompressed,
    }).catch(() => null);
    const suggestion =
      score && !facts.tone
        ? suggestIntroTone(score.musicXml, partPreferences)
        : null;
    const tempo = facts.tempos.some((found) => found.source === format)
      ? null
      : await readFileTempo(bytes, format, score?.musicXml).catch(() => null);

    if (suggestion) {
      facts.tone = {
        label: describeScoreTone(suggestion.part.name),
        midi: suggestion.midi,
      };
    }

    if (tempo) {
      facts.tempos.push(tempo);
    }
  }

  return signal?.aborted ? NO_FACTS : facts;
};

/** The starting note alone, for callers that need only the note. */
export const findIntroScoreTone = async (
  options: FindIntroScoreToneOptions,
): Promise<IntroScoreTone | null> => {
  return (await findIntroScoreFacts(options)).tone;
};
