import {
  MAX_INTRO_BPM,
  MIN_INTRO_BPM,
  midiToNoteName,
  type IntroTempo,
  type IntroTempoSource,
  type ItemIntro,
} from '@org/audio-library-models';
import { planPunchLeadIn, type PunchDraft } from '@org/audio-mixing';

/**
 * The punch sheet's `Before you sing` part (track-lead-in 5.1, design §10):
 * the `Count in` and `Starting note` switches, where their values come from,
 * and a tempo to type or tap when the track's intro has none.
 */

export const PUNCH_LEAD_IN_COPY = {
  heading: 'Before you sing',
  countInLabel: 'Count in',
  startingNoteLabel: 'Starting note',
  tempoLabel: 'Tempo',
  bpmLabel: 'Count-in tempo in BPM',
  tapLabel: 'Tap',
  hideTapLabel: 'Done tapping',
  noTempo: 'The track has no tempo. Type the BPM or tap it.',
  noNote: 'The track’s intro has no starting note.',
  addedCount: '“In” is close to the start, so a count plays before the track.',
} as const;

export type PunchLeadInView = {
  countInSource: string;
  /** True when the track's intro has no tempo, so the sheet asks for one. */
  needsTempo: boolean;
  /** The tempo typed or tapped here, as text for its field. */
  bpmText: string;
  canPlayNote: boolean;
  startingNoteSource: string;
  /** Why a count plays even though `Count in` is off. */
  addedNote?: string;
};

const DEFAULT_BEATS_PER_BAR = 4;
const DEFAULT_BEAT_UNIT = 4;

const formatBpm = (bpm: number) => `${Math.round(bpm * 10) / 10}`;

export const getPunchLeadInView = (
  draft: PunchDraft,
  intro: ItemIntro | undefined,
): PunchLeadInView => {
  const introTempo = intro?.tempo;
  const tone = intro?.tone;
  const countInSource = introTempo
    ? `At ${formatBpm(introTempo.bpm)} BPM, from the track’s intro.`
    : draft.tempo
      ? `At ${formatBpm(draft.tempo.bpm)} BPM, set here.`
      : PUNCH_LEAD_IN_COPY.noTempo;
  const leadIn =
    draft.inMs === null
      ? null
      : planPunchLeadIn({
          intro,
          countIn: Boolean(draft.countIn),
          startingNote: Boolean(draft.startingNote),
          tempo: draft.tempo,
          inMs: draft.inMs,
          preRollMs: draft.preRollMs,
        });

  return {
    bpmText: draft.tempo ? formatBpm(draft.tempo.bpm) : '',
    canPlayNote: Boolean(tone),
    countInSource,
    needsTempo: !introTempo,
    startingNoteSource: tone
      ? `${midiToNoteName(tone.midi)}, from the track’s intro.`
      : PUNCH_LEAD_IN_COPY.noNote,
    ...(leadIn?.addedCount ? { addedNote: PUNCH_LEAD_IN_COPY.addedCount } : {}),
  };
};

const withTempo = (
  draft: PunchDraft,
  bpm: number,
  source: IntroTempoSource,
): PunchDraft => {
  const tempo: IntroTempo = {
    beatUnit: draft.tempo?.beatUnit ?? DEFAULT_BEAT_UNIT,
    beatsPerBar: draft.tempo?.beatsPerBar ?? DEFAULT_BEATS_PER_BAR,
    bpm: Math.min(MAX_INTRO_BPM, Math.max(MIN_INTRO_BPM, bpm)),
    source,
  };

  return { ...draft, tempo };
};

/** A typed BPM; empty text clears it, and text that is not a number changes nothing. */
export const applyTypedBpm = (draft: PunchDraft, text: string): PunchDraft => {
  const trimmed = text.trim();

  if (trimmed === '') {
    const cleared = { ...draft };

    delete cleared.tempo;

    return cleared;
  }

  const bpm = Number(trimmed.replace(',', '.'));

  return Number.isFinite(bpm) && bpm > 0
    ? withTempo(draft, bpm, 'manual')
    : draft;
};

/** A tempo from the tap pad. */
export const applyTappedBpm = (draft: PunchDraft, bpm: number): PunchDraft =>
  withTempo(draft, bpm, 'tap');
