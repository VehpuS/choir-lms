import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { phaseForTempo } from './run-lib.mjs';
const SR = 44100;
const res = JSON.parse(readFileSync('./results-30s.json', 'utf8'));
const truth = JSON.parse(readFileSync('./truth.json', 'utf8'));
const decode = (file) => {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-t', '30', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  return new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4).slice();
};
const firstOnset = (d) => {
  const w = 220; let max = 0; const rms = [];
  for (let i = 0; i + w < d.length; i += w) { let e = 0; for (let j = i; j < i + w; j++) e += d[j] * d[j]; const r = Math.sqrt(e / w); rms.push(r); if (r > max) max = r; }
  const k = rms.findIndex((r) => r > max * 0.1);
  return (k * w) / SR;
};
const circ = (a, b, period) => { let d = ((a - b) % period + period) % period; if (d > period / 2) d -= period; return d; };
const ext = { '13': 'm4a' };
for (const n of Object.keys(truth).sort()) {
  const file = `${process.argv[2] ?? './tracks'}/${n}.${ext[n] ?? 'mp3'}`;
  const d = decode(file);
  const ref = firstOnset(d);
  const bpm = truth[n].bpm; const period = 60 / bpm;
  const env = Float32Array.from(res[n].env);
  const combTrue = phaseForTempo(env, bpm);
  const rtBpm = res[n].rbaTempogram?.bpm;
  const combRt = rtBpm ? phaseForTempo(env, rtBpm) : null;
  const wabd = res[n].wabd?.offset;
  const mt = res[n].musicTempo?.beats?.[0];
  const ms = (x) => (x == null ? 'n/a' : `${Math.round(circ(x, ref, period) * 1000)} ms`);
  console.log(`${n} truth ${bpm} first onset ${ref.toFixed(3)} s | comb@truth ${ms(combTrue)} | comb@tempogram(${rtBpm?.toFixed(1)}) ${ms(combRt)} | wabd ${ms(wabd)} | music-tempo ${ms(mt)}`);
}
