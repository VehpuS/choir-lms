// Spike 1.2 (track-lead-in): can the web build reach GetSongBPM, Deezer and
// AcoustID, and how often does a lookup find the right song for the choir's
// real files? Throwaway spike code. Run with Node 18 or later:
//
//   node spike/track-lead-in/lookup-check.mjs
//   GETSONGBPM_API_KEY=... node spike/track-lead-in/lookup-check.mjs
//
// It sends only song titles, artist names and cleaned-up file and folder
// names (no audio, no personal data), and writes lookup-results.json next to
// itself. Deezer needs no key; GetSongBPM is skipped without a key.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SAMPLE_FILES, SAMPLE_PART_FILES, SAMPLE_SONGS, queriesForFile } from './lookup-queries.mjs';

const ORIGIN = 'https://vehpus.github.io'; // the GitHub Pages origin of the web build
const GETSONGBPM_KEY = process.env.GETSONGBPM_API_KEY ?? '';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const norm = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/sixty[\s-]?four/g, '64')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '');

const isExpected = (expected, title, artist) => {
  const t = norm(title);
  const e = norm(expected.title);
  if (!t || !(t.includes(e) || e.includes(t))) return false;
  const artists = [expected.artist].flat().filter(Boolean);
  if (!artists.length) return true;
  const a = norm(artist);
  return artists.some((name) => a.includes(norm(name)) || norm(name).includes(a));
};

const getJson = async (url, init) => {
  const response = await fetch(url, init);
  const text = await response.text();
  try {
    return { status: response.status, body: JSON.parse(text) };
  } catch {
    return { status: response.status, body: text.slice(0, 200) };
  }
};

// 1. CORS: what the browser would see from the Pages origin.
const corsTargets = [
  { service: 'deezer', url: 'https://api.deezer.com/search?q=snow%20red%20hot%20chili%20peppers&limit=1' },
  {
    service: 'getsongbpm',
    url: `https://api.getsongbpm.com/search/?api_key=${encodeURIComponent(GETSONGBPM_KEY || 'no-key')}&type=song&lookup=snow`,
  },
  {
    service: 'acoustid',
    url: 'https://api.acoustid.org/v2/lookup?client=no-key&duration=200&fingerprint=AQAAA',
  },
];

const checkCors = async ({ service, url }) => {
  const result = { service };
  try {
    const get = await fetch(url, { headers: { Origin: ORIGIN } });
    result.getStatus = get.status;
    result.allowOrigin = get.headers.get('access-control-allow-origin');
    result.contentType = get.headers.get('content-type');
  } catch (error) {
    result.getError = String(error);
  }
  try {
    const preflight = await fetch(url, {
      method: 'OPTIONS',
      headers: {
        Origin: ORIGIN,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'x-api-key',
      },
    });
    result.preflightStatus = preflight.status;
    result.preflightAllowOrigin = preflight.headers.get('access-control-allow-origin');
    result.preflightAllowHeaders = preflight.headers.get('access-control-allow-headers');
  } catch (error) {
    result.preflightError = String(error);
  }
  // A browser call works only when allow-origin is * or the Pages origin.
  result.browserCanRead = [result.allowOrigin].some((value) => value === '*' || value === ORIGIN);
  return result;
};

// 2. Deezer matching.
const deezerSearch = async (q) => {
  await sleep(150); // Deezer allows about 50 requests per 5 seconds
  const { body } = await getJson(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=5`);
  return (body?.data ?? []).map((track) => ({ id: track.id, title: track.title, artist: track.artist?.name }));
};

const deezerBpm = async (id) => {
  await sleep(150);
  const { body } = await getJson(`https://api.deezer.com/track/${id}`);
  return body?.bpm ?? null;
};

const deezerForQueries = async (expected, queries) => {
  const tried = [];
  let firstListQuery = null;
  for (const query of queries) {
    const q = query.artist && query.source === 'tags' ? `artist:"${query.artist}" track:"${query.title}"` : query.text;
    let results = await deezerSearch(q);
    if (!results.length && q !== query.text) results = await deezerSearch(query.text);
    const rank = results.findIndex((r) => isExpected(expected, r.title, r.artist));
    tried.push({ source: query.source, q, results: results.length, rank: rank >= 0 ? rank + 1 : null, top: results[0] ?? null });
    if (results.length && !firstListQuery) firstListQuery = tried.at(-1);
    if (rank >= 0) {
      const bpm = await deezerBpm(results[rank].id);
      return { found: true, source: query.source, rank: rank + 1, match: results[rank], bpm, firstListIsRight: firstListQuery === tried.at(-1), tried };
    }
  }
  return { found: false, tried };
};

// 3. GetSongBPM matching (only with a key).
const getSongBpmSearch = async (title, artist) => {
  await sleep(300);
  const lookup = artist ? `song:${title} artist:${artist}` : title;
  const type = artist ? 'both' : 'song';
  const { status, body } = await getJson(
    `https://api.getsongbpm.com/search/?api_key=${encodeURIComponent(GETSONGBPM_KEY)}&type=${type}&lookup=${encodeURIComponent(lookup)}`,
  );
  const list = Array.isArray(body?.search) ? body.search : [];
  return { status, results: list.slice(0, 5).map((s) => ({ id: s.id, title: s.title, artist: s.artist?.name, tempo: s.tempo ? Number(s.tempo) : null })) };
};

const getSongBpmForQueries = async (expected, queries) => {
  const tried = [];
  for (const query of queries) {
    let { status, results } = await getSongBpmSearch(query.title, query.artist);
    if (!results.length && query.artist) ({ status, results } = await getSongBpmSearch(query.text));
    const rank = results.findIndex((r) => isExpected(expected, r.title, r.artist));
    tried.push({ source: query.source, status, results: results.length, rank: rank >= 0 ? rank + 1 : null, top: results[0] ?? null });
    if (rank >= 0) return { found: true, source: query.source, rank: rank + 1, match: results[rank], bpm: results[rank].tempo, tried };
  }
  return { found: false, tried };
};

const main = async () => {
  const report = { origin: ORIGIN, ranAt: new Date().toISOString(), cors: [], files: [], parts: [], songs: [] };
  for (const target of corsTargets) report.cors.push(await checkCors(target));

  for (const file of SAMPLE_FILES) {
    const queries = queriesForFile(file);
    const entry = { n: file.n, file: file.file, expected: file.expected, queries: queries.map((q) => `${q.source}: ${q.text}`) };
    entry.deezer = await deezerForQueries(file.expected, queries);
    if (GETSONGBPM_KEY) entry.getsongbpm = await getSongBpmForQueries(file.expected, queries);
    report.files.push(entry);
  }
  for (const part of SAMPLE_PART_FILES) {
    const queries = queriesForFile(part);
    report.parts.push({ file: part.file, deezer: await deezerForQueries(part.expected, queries) });
  }
  for (const song of SAMPLE_SONGS) {
    const queries = [{ source: 'tags', title: song.title, artist: song.artist, text: `${song.title} ${song.artist}` }];
    const entry = { ...song, deezer: await deezerForQueries(song, queries) };
    if (GETSONGBPM_KEY) entry.getsongbpm = await getSongBpmForQueries(song, queries);
    report.songs.push(entry);
  }

  const out = join(dirname(fileURLToPath(import.meta.url)), 'lookup-results.json');
  writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);

  console.log('\nCORS from', ORIGIN);
  for (const c of report.cors) {
    console.log(`  ${c.service}: GET ${c.getStatus ?? c.getError}, allow-origin ${c.allowOrigin ?? 'none'}; preflight ${c.preflightStatus ?? c.preflightError}, allow-origin ${c.preflightAllowOrigin ?? 'none'} -> ${c.browserCanRead ? 'browser can read' : 'browser blocked'}`);
  }
  const line = (label, r) =>
    r ? (r.found ? `${label} found via ${r.source} (rank ${r.rank}), bpm ${r.bpm || 'none'}` : `${label} not found`) : '';
  console.log('\nSample files');
  for (const f of report.files) console.log(`  #${f.n} ${f.expected.title}: ${line('Deezer', f.deezer)}${f.getsongbpm ? `; ${line('GetSongBPM', f.getsongbpm)}` : ''}`);
  console.log('\nPart files');
  for (const p of report.parts) console.log(`  ${p.file}: ${line('Deezer', p.deezer)}`);
  console.log('\nSong list (title and artist)');
  for (const s of report.songs) console.log(`  ${s.title} (${[s.artist].flat()[0]}): ${line('Deezer', s.deezer)}${s.getsongbpm ? `; ${line('GetSongBPM', s.getsongbpm)}` : ''}`);
  const count = (list, key) => `${list.filter((x) => x[key]?.found).length} of ${list.length}`;
  console.log(`\nDeezer: files ${count(report.files, 'deezer')}, songs ${count(report.songs, 'deezer')}; with a bpm: ${report.songs.filter((s) => s.deezer.bpm).length} of ${report.songs.length} songs`);
  if (GETSONGBPM_KEY) console.log(`GetSongBPM: files ${count(report.files, 'getsongbpm')}, songs ${count(report.songs, 'getsongbpm')}`);
  console.log(`\nFull results: ${out}`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
