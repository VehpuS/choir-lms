// Spike 1.3: run the beat trackers over the first 30 s of each track.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { analyzeChannelData, applyLowpass } from 'realtime-bpm-analyzer/node';
import { guess as wabdGuess } from './wabd/guess.js';
import MusicTempo from 'music-tempo';

const DIR = process.argv[2];
const SECONDS = Number(process.argv[3] ?? 30);
const SR = 44100;

const decode = (file, start = 0) => {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(start), '-t', String(SECONDS), '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  return new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4).slice();
};

const lowpass240 = async (data) => applyLowpass(data, SR, { frequency: 240, q: 1 });

// Onset strength: half-wave rectified spectral-ish flux on 512-sample frames (energy difference in bands).
const HOP = 441; // 10 ms
const onsetEnvelope = (data) => {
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

const results = {};
const files = readdirSync(DIR).filter((f) => /^\d\d\./.test(f)).sort();
for (const f of files) {
  const n = f.slice(0, 2);
  const data = decode(`${DIR}/${f}`);
  const r = { n };
  const t0 = performance.now();
  try {
    const rt = await analyzeChannelData(data, SR);
    r.rbaTempogram = rt && { bpm: rt.bpmExact, conf: rt.confidence, cands: rt.candidates.map((c) => `${c.bpm}:${c.relation}`) };
  } catch (e) { r.rbaTempogram = { error: String(e) }; }
  r.msRbaTempogram = Math.round(performance.now() - t0);
  try {
    const rp = await analyzeChannelData(data, SR, { engine: { name: 'peaks' } });
    r.rbaPeaks = rp && { bpm: rp.bpmExact, conf: rp.confidence, cands: rp.candidates.map((c) => `${c.bpm}:${c.relation}`) };
  } catch (e) { r.rbaPeaks = { error: String(e) }; }
  const t1 = performance.now();
  try {
    const g = wabdGuess(await lowpass240(data), SR);
    r.wabd = { bpm: g.tempo, offset: g.offset };
  } catch (e) { r.wabd = { error: String(e) }; }
  r.msWabd = Math.round(performance.now() - t1);
  const t2 = performance.now();
  try {
    const mt = new MusicTempo(data);
    r.musicTempo = { bpm: Number(mt.tempo), beats: mt.beats.slice(0, 8).map((b) => Number(b.toFixed(3))) };
  } catch (e) { r.musicTempo = { error: String(e) }; }
  r.msMusicTempo = Math.round(performance.now() - t2);
  r.env = Array.from(onsetEnvelope(data)); // kept for phase checks
  results[n] = r;
  console.error(n, JSON.stringify({ rt: r.rbaTempogram?.bpm, pk: r.rbaPeaks?.bpm, wabd: r.wabd?.bpm, mt: r.musicTempo?.bpm }));
}
writeFileSync(`./results-${SECONDS}s.json`, JSON.stringify(results));
