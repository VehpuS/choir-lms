import { matchPreferredParts } from './part-preferences.ts';
import { extractPartFirstNotes } from './score-notes.ts';
import { extractScoreParts, type ScorePart } from './score-parts.ts';

// The starting note the `Intro` sheet suggests from an attached score
// (track-lead-in Decision 6): the first note of the user's part, or of the top
// part when none of their parts is in the score.

export type IntroToneSuggestion = {
  /** The sounding note, as a MIDI number. */
  readonly midi: number;
  /** The part it came from, for "Alto's first note in the score". */
  readonly part: ScorePart;
  /** True when the part is one of the user's; false for the top part. */
  readonly fromPreferredPart: boolean;
};

/**
 * Suggests a starting note from a MusicXML score and the user's part
 * preferences, in their order. Gives null when no part has a pitched note.
 */
export const suggestIntroTone = (
  musicXml: string,
  partPreferences: readonly string[],
): IntroToneSuggestion | null => {
  const firstNotes = extractPartFirstNotes(musicXml);
  const parts = extractScoreParts(musicXml).filter((part) =>
    firstNotes.has(part.id),
  );
  const suggestion = (
    part: ScorePart | undefined,
    fromPreferredPart: boolean,
  ) => {
    const midi = part ? firstNotes.get(part.id) : undefined;
    return part && midi !== undefined
      ? { midi, part, fromPreferredPart }
      : null;
  };
  const preferred = matchPreferredParts(parts, partPreferences)[0];

  if (preferred) {
    return suggestion(preferred, true);
  }

  const topSung = parts.find(({ kind }) => kind !== 'instrumental');

  return suggestion(topSung ?? parts[0], false);
};
