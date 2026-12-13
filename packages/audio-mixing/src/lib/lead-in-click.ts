/**
 * The lead-in's metronome click (track-lead-in 3.1): a short sine burst with
 * a fast attack and an exponential decay, so it reads as a tick over a track
 * and its onset is sharp enough to count to. The accented click (the bar's
 * downbeat) is higher and louder. Pure, so playback, the `Intro` sheet's
 * preview and the punch pre-roll render the same sound.
 */

const MS_PER_SECOND = 1_000;

/** How long a click lasts; its decay is far below audible by then. */
export const LEAD_IN_CLICK_MS = 40;
const ATTACK_MS = 1;
const DECAY_TIME_CONSTANT_MS = 6;
/** A short fade at the end, so cutting off the decay does not click. */
const END_FADE_MS = 4;

const ACCENT_HZ = 1_760;
const BEAT_HZ = 1_320;
const ACCENT_LEVEL = 1;
const BEAT_LEVEL = 0.7;

/** One click's samples, peaking at 1 (accented) or 0.7, at `sampleRate`. */
export const renderLeadInClick = (
  sampleRate: number,
  accent: boolean,
): Float32Array => {
  const length = Math.round((LEAD_IN_CLICK_MS / MS_PER_SECOND) * sampleRate);
  const frequency = accent ? ACCENT_HZ : BEAT_HZ;
  const level = accent ? ACCENT_LEVEL : BEAT_LEVEL;
  const attackSamples = Math.max(
    1,
    Math.round((ATTACK_MS / MS_PER_SECOND) * sampleRate),
  );
  const decaySamples = (DECAY_TIME_CONSTANT_MS / MS_PER_SECOND) * sampleRate;
  const fadeSamples = Math.max(
    1,
    Math.round((END_FADE_MS / MS_PER_SECOND) * sampleRate),
  );

  return Float32Array.from({ length }, (_, index) => {
    const envelope =
      index < attackSamples
        ? index / attackSamples
        : Math.exp(-(index - attackSamples) / decaySamples);
    const fade = Math.min(1, (length - 1 - index) / fadeSamples);

    return (
      level *
      envelope *
      fade *
      Math.sin((2 * Math.PI * frequency * index) / sampleRate)
    );
  });
};
