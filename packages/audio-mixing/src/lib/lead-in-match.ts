/**
 * Where a short capture of the playing track came from (track-lead-in 3.1,
 * the Chromium closed loop; spike 1.1 strategy C). The capture is what the
 * media element played, tapped on its way to the output; it is matched
 * against the decoded file to learn when the start point reaches the output,
 * so the error can be corrected behind the closed gate. Pure, ported from the
 * spike's `locateStartPoint`.
 */

/** How far from the expected position each window is searched, in seconds. */
export const LEAD_IN_MATCH_SEARCH_SECONDS = 0.15;
/**
 * Short windows of the capture, each matched on its own. Time-stretched
 * output (shaped speeds) is made of short copies of the source, so a short
 * window still matches; later windows skip the stretcher's start-up. The
 * median of their answers is used.
 */
export const LEAD_IN_MATCH_WINDOW_FRAMES = 1_024;
export const LEAD_IN_MATCH_OFFSETS_FRAMES = [0, 1_024, 2_048, 4_096, 6_144];
/** The capture the matching needs: about 190 ms at 44.1 kHz. */
export const LEAD_IN_CAPTURE_FRAMES = 8_192;
/** Windows that match worse than this are left out of the median. */
export const LEAD_IN_MIN_MATCH_SCORE = 0.6;

export type LeadInReference = {
  /** One channel of the decoded file, or a slice of it. */
  samples: Float32Array;
  sampleRate: number;
  /** Where `samples` starts in the file, in seconds (0 for the whole file). */
  startSeconds?: number;
};

export type LeadInCapture = {
  /** The context frame of the capture's first sample. */
  frame: number;
  samples: Float32Array;
};

export type LeadInMatch = {
  /** When the start point reaches (or reached) the output, context seconds. */
  startPointTime: number;
  /** Median similarity of the windows used, from −1 to 1. */
  score: number;
};

const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
};

/** The file position, near `expectedSeconds`, that a window best matches. */
export const matchLeadInWindow = (
  reference: LeadInReference,
  window: Float32Array,
  expectedSeconds: number,
  searchSeconds = LEAD_IN_MATCH_SEARCH_SECONDS,
) => {
  const { samples, sampleRate, startSeconds = 0 } = reference;
  const expected = Math.round((expectedSeconds - startSeconds) * sampleRate);
  const search = Math.round(searchSeconds * sampleRate);
  let windowEnergy = 0;

  for (const value of window) {
    windowEnergy += value * value;
  }

  let best = { lag: 0, score: -Infinity };

  for (let lag = -search; lag <= search; lag += 1) {
    const start = expected + lag;

    if (start < 0 || start + window.length > samples.length) {
      continue;
    }

    let dot = 0;
    let energy = 0;

    for (let index = 0; index < window.length; index += 1) {
      const value = samples[start + index];

      dot += value * window[index];
      energy += value * value;
    }

    const score = dot / Math.sqrt(energy * windowEnergy || 1);

    if (score > best.score) {
      best = { lag, score };
    }
  }

  return {
    positionSeconds: startSeconds + (expected + best.lag) / sampleRate,
    score: best.score,
  };
};

/**
 * When the start point reaches the output, from a capture that began at
 * `capture.frame` and is expected to start at file position
 * `expectedSeconds`, with the content moving at `rate` file seconds per
 * context second.
 */
export const locateLeadInStartPoint = (
  reference: LeadInReference,
  capture: LeadInCapture,
  options: {
    expectedSeconds: number;
    startSeconds: number;
    rate: number;
    searchSeconds?: number;
  },
): LeadInMatch => {
  const { sampleRate } = reference;
  const { expectedSeconds, rate, searchSeconds, startSeconds } = options;
  const estimates = LEAD_IN_MATCH_OFFSETS_FRAMES.filter(
    (offset) => offset + LEAD_IN_MATCH_WINDOW_FRAMES <= capture.samples.length,
  ).map((offset) => {
    const window = capture.samples.subarray(
      offset,
      offset + LEAD_IN_MATCH_WINDOW_FRAMES,
    );
    const { positionSeconds, score } = matchLeadInWindow(
      reference,
      window,
      expectedSeconds + (offset / sampleRate) * rate,
      searchSeconds,
    );
    const frameTime = (capture.frame + offset) / sampleRate;

    return {
      score,
      startPointTime: frameTime + (startSeconds - positionSeconds) / rate,
    };
  });
  const good = estimates.filter(
    ({ score }) => score >= LEAD_IN_MIN_MATCH_SCORE,
  );
  const used = good.length ? good : estimates;

  return {
    startPointTime: median(used.map(({ startPointTime }) => startPointTime)),
    score: median(used.map(({ score }) => score)),
  };
};

/** How much of the file around the start point is kept to match against. */
export const LEAD_IN_REFERENCE_MARGIN_SECONDS = 3;

/**
 * The part of a decoded channel around the start point that matching needs,
 * copied so the rest of the decoded file can be freed.
 */
export const sliceLeadInReference = (
  channel: Float32Array,
  sampleRate: number,
  startSeconds: number,
  marginSeconds = LEAD_IN_REFERENCE_MARGIN_SECONDS,
): LeadInReference => {
  const from = Math.max(
    0,
    Math.floor((startSeconds - marginSeconds) * sampleRate),
  );
  const to = Math.min(
    channel.length,
    Math.ceil((startSeconds + marginSeconds) * sampleRate),
  );

  return {
    samples: channel.slice(from, Math.max(from, to)),
    sampleRate,
    startSeconds: from / sampleRate,
  };
};
