/**
 * The audio check's worker (track-lead-in task 4.4, Decision 5). It is plain
 * JavaScript, like the app's worklets, because the web build loads it from a
 * blob URL. The worker is the beat tracker's CommonJS build, shipped as the
 * `realtime-bpm-analyzer.jslib` asset, followed by this body.
 *
 * In: `{ samples: Float32Array, sampleRate: number }`, mono.
 * Out: `{ type: 'result', reading }` or `{ type: 'error', message }`, where
 * `reading` is null when no tempo was found, else the tempo, its confidence,
 * the other readings (double, half) and `firstBeatSec`: the beat of the
 * tempo's grid nearest the first sound, in seconds from the first sample.
 */
export const INTRO_ANALYSIS_WORKER_BODY = `
const analyzeChannelData = module.exports.analyzeChannelData;

// 10 ms frames: each frame's energy, and how much louder it got (onsets).
const framesOf = (samples, hop) => {
  const count = Math.floor(samples.length / hop);
  const energy = new Float32Array(count);
  const onsets = new Float32Array(count);
  let previous = 0;
  for (let frame = 0; frame < count; frame += 1) {
    let sum = 0;
    for (let i = frame * hop; i < (frame + 1) * hop; i += 1) {
      sum += samples[i] * samples[i];
    }
    energy[frame] = sum / hop;
    const loud = Math.log1p(1000 * sum);
    onsets[frame] = Math.max(0, loud - previous);
    previous = loud;
  }
  return { energy, onsets };
};

// The grid offset, in frames, that collects the most onset strength.
const gridOffset = (onsets, period) => {
  let best = 0;
  let bestScore = -1;
  for (let offset = 0; offset < period; offset += 0.25) {
    let score = 0;
    for (let t = offset; t < onsets.length - 1; t += period) {
      const k = Math.floor(t);
      const w = t - k;
      score += onsets[k] * (1 - w) + onsets[k + 1] * w;
    }
    if (score > bestScore) {
      best = offset;
      bestScore = score;
    }
  }
  return best;
};

// The first frame whose level reaches a tenth of the loudest (a hundredth of
// its energy).
const firstSound = (energy) => {
  let loudest = 0;
  for (let i = 0; i < energy.length; i += 1) {
    loudest = Math.max(loudest, energy[i]);
  }
  const threshold = loudest / 100;
  for (let i = 0; i < energy.length; i += 1) {
    if (energy[i] >= threshold) {
      return i;
    }
  }
  return 0;
};

const firstBeatSec = (samples, sampleRate, bpm) => {
  const hop = Math.max(1, Math.round(sampleRate / 100));
  const { energy, onsets } = framesOf(samples, hop);
  const period = (60 / bpm) * (sampleRate / hop);
  const offset = gridOffset(onsets, period);
  const beats = Math.max(0, Math.round((firstSound(energy) - offset) / period));
  return ((offset + beats * period) * hop) / sampleRate;
};

self.onmessage = async (event) => {
  const { samples, sampleRate } = event.data;
  try {
    const reading = await analyzeChannelData(samples, sampleRate);
    self.postMessage({
      type: 'result',
      reading: reading && {
        bpm: reading.bpm,
        bpmExact: reading.bpmExact,
        candidates: reading.candidates.map(({ bpm, relation }) => ({ bpm, relation })),
        confidence: reading.confidence,
        firstBeatSec: firstBeatSec(samples, sampleRate, reading.bpmExact),
      },
    });
  } catch (error) {
    self.postMessage({ type: 'error', message: String((error && error.message) || error) });
  }
};
`;

/** The whole worker: the library's CommonJS build in a module shim, then the body. */
export const buildIntroAnalysisWorkerSource = (libraryText: string) =>
  [
    'const module = { exports: {} };',
    '(function (module, exports) {',
    libraryText,
    '})(module, module.exports);',
    INTRO_ANALYSIS_WORKER_BODY,
  ].join('\n');
