import { midiToNoteName } from '@org/audio-library-models';
import type { LeadInPlan } from '@org/audio-mixing';

/**
 * What the on-screen count shows at a moment of the lead-in (track-lead-in
 * 3.3, design §10 "During playback"): the beat in a ring, `Bar n of m`, a
 * dot per beat of the bar, and the starting note while it sounds. A silence
 * counts down its seconds instead. Null once the music is in, or when the
 * intro hides its count.
 */

export type LeadInCountModel = {
  /** The ring: the beat in its bar, or the seconds left of a silence. */
  ring: string;
  /** `Bar 1 of 2`; null for a silence or a note alone. */
  barLabel: string | null;
  /** One per beat of the bar; `true` for beats already counted. */
  dots: boolean[];
  /** Whether the beat in the ring is a bar's first, accented beat. */
  isAccent: boolean;
  /** The starting note's name while it sounds, after the pitch shift. */
  note: string | null;
  /** One line for screen readers. */
  accessibilityLabel: string;
};

const MS_PER_SECOND = 1_000;

export const getLeadInCountModel = (
  plan: LeadInPlan,
  elapsedMs: number,
): LeadInCountModel | null => {
  const { beats, tone } = plan;
  // A punch pre-roll plays its own track audio before the count starts.
  const firstSoundMs = Math.min(
    beats[0]?.atMs ?? Number.POSITIVE_INFINITY,
    tone?.startMs ?? Number.POSITIVE_INFINITY,
  );

  if (
    !plan.showVisualCount ||
    elapsedMs >= plan.totalMs ||
    (Number.isFinite(firstSoundMs) &&
      firstSoundMs > 0 &&
      elapsedMs < firstSoundMs)
  ) {
    return null;
  }

  const note =
    tone && elapsedMs >= tone.startMs && elapsedMs < tone.endMs
      ? midiToNoteName(tone.midi)
      : null;
  const noteText = note ? `, starting note ${note}` : '';

  if (beats.length === 0) {
    const secondsLeft = Math.max(
      1,
      Math.ceil((plan.totalMs - Math.max(0, elapsedMs)) / MS_PER_SECOND),
    );

    return {
      ring: String(secondsLeft),
      barLabel: null,
      dots: [],
      isAccent: false,
      note,
      accessibilityLabel: `Intro, music in ${secondsLeft} s${noteText}`,
    };
  }

  // Before the first click the count shows its first beat, not yet lit.
  const index = beats.reduce(
    (found, beat, at) => (beat.atMs <= elapsedMs ? at : found),
    -1,
  );
  const beat = beats[Math.max(0, index)] ?? beats[0];
  const bars = beats[beats.length - 1]?.bar ?? 1;
  const beatsPerBar = Math.max(...beats.map((each) => each.beatInBar));
  const counted = index < 0 ? 0 : beat.beatInBar;
  const barLabel = `Bar ${beat.bar} of ${bars}`;

  return {
    ring: String(beat.beatInBar),
    barLabel,
    dots: Array.from({ length: beatsPerBar }, (_, at) => at < counted),
    isAccent: beat.accent && index >= 0,
    note,
    accessibilityLabel: `Intro, ${barLabel.toLowerCase()}, beat ${beat.beatInBar}${noteText}`,
  };
};

/**
 * The count as one status line, for the mini-player and the side pane, so
 * they show the intro without growing (track-lead-in 7.8).
 */
export const describeLeadInCountLine = (model: LeadInCountModel) => {
  const count = model.barLabel
    ? `${model.barLabel} · beat ${model.ring}`
    : `music in ${model.ring} s`;

  return model.note ? `Intro · ${count} · ${model.note}` : `Intro · ${count}`;
};
