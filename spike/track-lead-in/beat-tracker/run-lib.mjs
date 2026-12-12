const SR = 44100;
// Onset strength: half-wave rectified spectral-ish flux on 512-sample frames (energy difference in bands).
export const HOP = 441; // 10 ms
export const onsetEnvelope = (data) => {
  const frames = Math.floor(data.length / HOP);
  const env = new Float32Array(frames);
  let prev = 0;
  for (let i = 0; i < frames; i += 1) {
    let e = 0;
    for (let j = i * HOP; j < (i + 1) * HOP; j += 1) e += data[j] * data[j];
    const loud = Math.log1p(1000 * e);
    env[i] = Math.max(0, loud - prev);
    prev = loud;
  }
  return env;
};
// Phase given a tempo: the offset (s) whose beat grid collects the most onset strength.
export const phaseForTempo = (env, bpm) => {
  const period = 60 / bpm / (HOP / SR); // in frames
  let best = { offset: 0, score: -1 };
  for (let p = 0; p < period; p += 0.25) {
    let s = 0;
    for (let t = p; t < env.length - 1; t += period) {
      const k = Math.floor(t), w = t - k;
      s += env[k] * (1 - w) + env[k + 1] * w;
    }
    if (s > best.score) best = { offset: (p * HOP) / SR, score: s };
  }
  return best.offset;
};
