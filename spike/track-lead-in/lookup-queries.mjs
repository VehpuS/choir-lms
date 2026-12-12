// Spike 1.2 (track-lead-in): the sample the online lookup is measured on, and
// the file name clean-up from design Decision 5. Throwaway spike code.

// Words that name a part, a take or a file's purpose rather than the song.
// They are only stripped at the edges of a name's dash-separated segments, so
// a title such as "All Is One" keeps its words.
const NOISE_PHRASES = [
  'mezzo-soprano', 'soprano', 'mezzo', 'alto', 'tenor', 'baritone', 'bass',
  'bar', 'sop', 'satb', 'beatbox', 'all voices', 'voices', 'no piano',
  'piano', 'click', 'recorded', 'guides', 'guide', 'karaoke', 'instrumental',
  'backing track with metronom', 'backing track with metronome',
  'backing track', 'metronome', 'a capella', 'a cappella', 'acapella',
  'official video', 'official audio', 'lyric video', 'choir only', 'choir',
  'chorus', 'verse', 'bridge', 'intro', 'outro', 'post-chorus', 'post',
  'pre-chorus', 'buildup', 'short', 'original song', 'new musescore',
  'musescore', 'audio', 'demo', 'preview', 'previews', 'deluxe edition',
  'napalm records', 'accompaniment in', 'accompaniment', 'practice loops',
  'raw material', 'y',
];

// Words dropped only when a whole segment is made of them ("All - Recorded").
const WHOLE_SEGMENT_NOISE = /^(?:all|with|without|combined|tutti)$/i;

const NOISE_PATTERN = new RegExp(
  `^(?:${NOISE_PHRASES.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')}|[a-g](?:#|b)? (?:major|minor))$`,
  'i',
);

const stripEdges = (segment) => {
  const words = segment.split(/\s+/).filter(Boolean);
  const isNoiseAt = (from, length) =>
    NOISE_PATTERN.test(words.slice(from, from + length).join(' ').replace(/[,.]$/, ''));
  while (words.length && /^\d{1,3}$/.test(words[0])) words.shift(); // track numbers
  let changed = true;
  while (changed && words.length) {
    changed = false;
    for (let length = Math.min(5, words.length); length >= 1; length -= 1) {
      if (isNoiseAt(words.length - length, length)) {
        words.splice(words.length - length, length);
        changed = true;
        break;
      }
      if (isNoiseAt(0, length)) {
        words.splice(0, length);
        changed = true;
        break;
      }
    }
  }
  const result = words.join(' ').replace(/^[-,\s]+|[-,\s]+$/g, '');
  return WHOLE_SEGMENT_NOISE.test(result) ? '' : result;
};

/**
 * Turns a file or folder name into lookup segments (Decision 5's clean-up):
 * drops the extension, dates, versions, loop numbers, bracketed notes made
 * only of noise words, and noise words at the edges of each segment.
 */
export const cleanSegments = (name) => {
  const text = name
    .replace(/\.(mp3|m4a|wav|aac|ogg|flac|mid|midi|musicxml|mxl|mscz)$/i, '')
    .replace(/_/g, ' ')
    .replace(/\b(?:audio-)?\d{4}-\d{2}(?:-\d{2}(?:-\d{2}-\d{2}-\d{2})?)?\b/gi, ' ')
    .replace(/^\d{6}\s*-\s*/, ' ')
    .replace(/\b(?:19|20)\d{2}\b/g, ' ')
    .replace(/\bv\d+(?:\.\d+)*\b/gi, ' ')
    .replace(/\bL\d{1,3}\b/g, ' ')
    .replace(/\bbars?\s*\d+\s*[-–]\s*\d+\b/gi, ' ')
    .replace(/\(([^()]*)\)/g, (whole, inner) => (stripEdges(inner) ? whole : ' '))
    .replace(/(\S)-(?=[A-Za-z]+$)/, '$1 - ')
    .replace(/\s+/g, ' ');
  const seen = new Set();
  return text
    .split(/\s+-\s+|\s+-(?=\S)|(?<=\S)-\s+/)
    .map((segment) => stripEdges(segment.replace(/^[-\s]+|[-\s]+$/g, '')))
    .filter((segment) => {
      const key = segment.toLowerCase();
      if (!segment || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

export const cleanName = (name) => cleanSegments(name).join(' ');

/** Reads "Artist - Title" or "Title - Artist" when a name has two segments. */
export const splitArtistTitle = (segments) => {
  if (segments.length === 2) return { title: segments[1], artist: segments[0], alt: true };
  return { title: segments.join(' ') };
};

// The 17 sample tracks (sample-tracks.md) with their tags, file name and
// folder, and the song a correct match is. expected.title is matched loosely.
export const SAMPLE_FILES = [
  { n: 1, tags: { title: 'All Is One', artist: 'Orphaned Land' }, file: 'Orphaned Land - All Is One (Deluxe Edition) - 01 All Is One.mp3', folder: 'Louis', expected: { title: 'All Is One', artist: 'Orphaned Land' } },
  { n: 2, file: 'GLORYHAMMER - Starfighters Of Leuchars (Official Video) Napalm Records.mp3', folder: 'RAW Material', expected: { title: 'Starfighters of Leuchars', artist: 'Gloryhammer' } },
  { n: 3, file: 'Starfighters chorus choir only.mp3', folder: 'RAW Material', parentFolder: '261015 - Starfighters of Leuchars', expected: { title: 'Starfighters of Leuchars', artist: 'Gloryhammer' } },
  { n: 4, tags: { title: 'Snow ((Hey Oh))', artist: 'Red Hot Chili Peppers' }, file: 'Original Song - Snow (Hey Oh) - Red Hot Chilli Peppers.mp3', folder: 'V1', parentFolder: 'Snow (Hey Oh) 2022', expected: { title: 'Snow', artist: 'Red Hot Chili Peppers' } },
  { n: 5, file: 'Loser, Baby - Hazbin Hotel.mp3', folder: 'Broadway with a Twist', expected: { title: 'Loser, Baby', artist: 'Hazbin Hotel' } },
  { n: 6, tags: { title: 'Ellington, Duke - Caravan (Ella Fitzgerald version) - backing track with metronom', artist: 'Eduard Timershin' }, file: 'Ellington, Duke -  Caravan (Ella Fitzgerald version) - backing track with metronom - Eduard Timershin 2.mp3', folder: 'סמסטר 3 - פיתוח קול קלאסי', expected: { title: 'Caravan', artist: ['Ella Fitzgerald', 'Duke Ellington'] } },
  { n: 7, file: 'Radio_Video_-_A_Capella - V7.0 - Piano.mp3', folder: 'Piano Guides', parentFolder: 'Radio-Video - 2022', expected: { title: 'Radio/Video', artist: 'System of a Down' } },
  { n: 8, file: "When I'm Sixty Four - New Musescore.mp3", folder: 'CantAI', parentFolder: 'When I’m 64', expected: { title: "When I'm Sixty-Four", artist: 'The Beatles' } },
  { n: 9, tags: { title: 'Ici-bas! - Fauré - accompaniment in F# minor', artist: 'Classical Song Tracks' }, file: 'משה - Ici-bas! - Fauré - F# minor.mp3', folder: 'Semester 2', expected: { title: 'Ici-bas', artist: ['Fauré', 'Faure'] } },
  { n: 10, file: 'Nothing Left to Lose (karaoke).mp3', folder: 'Broadway with a Twist', expected: { title: 'Nothing Left to Lose', artist: ['Tangled', 'Mandy Moore', 'Rapunzel'] } },
  { n: 11, file: 'All - Recorded.mp3', folder: 'Without Beatbox', parentFolder: 'Radio-Video - 2022', expected: { title: 'Radio/Video', artist: 'System of a Down' } },
  { n: 12, file: 'All - Recorded.mp3', folder: 'Combined Guides', parentFolder: 'Radio-Video - 2022', expected: { title: 'Radio/Video', artist: 'System of a Down' } },
  { n: 13, file: 'All voices, no piano (short).m4a', folder: 'V1', parentFolder: 'Snow (Hey Oh) 2022', expected: { title: 'Snow', artist: 'Red Hot Chili Peppers' } },
  { n: 14, file: 'The Cave Y - A Capella AUDIO-2024-04-11-19-12-48.m4a', folder: 'The cave', parentFolder: 'Orphaned Land', expected: { title: 'The Cave', artist: 'Orphaned Land' } },
  { n: 15, tags: { title: 'Radio video choir buildup' }, file: 'Radio video choir buildup.m4a', folder: '2024-07 - Hellscore final rehearsal 23-24 season', expected: { title: 'Radio/Video', artist: 'System of a Down' } },
  { n: 16, tags: { title: 'Moshe_Radio_Video_Click' }, file: 'Moshe_Radio_Video_Click.mp3', folder: 'Previews', parentFolder: 'Radio-Video - 2022', expected: { title: 'Radio/Video', artist: 'System of a Down' } },
  { n: 17, file: 'L01 - Intro - All.mp3', folder: 'Practice Loops', parentFolder: 'Radio-Video - 2022', expected: { title: 'Radio/Video', artist: 'System of a Down' } },
];

// Part files named after the song (sample-tracks.md, spike 1.2 section).
export const SAMPLE_PART_FILES = [
  { file: 'Christmas Truce Post-Chorus BAR.mp3', expected: { title: 'Christmas Truce', artist: 'Sabaton' } },
  { file: 'Radio_Video_-_A_Capella - V7.0-Alto.mp3', expected: { title: 'Radio/Video', artist: 'System of a Down' } },
];

// The song list as a user would type it or as good tags would carry it.
export const SAMPLE_SONGS = [
  ['Radio/Video', 'System of a Down'],
  ['Snow (Hey Oh)', 'Red Hot Chili Peppers'],
  ['Killing in the Name', 'Rage Against the Machine'],
  ['Du Hast', 'Rammstein'],
  ['The Hell Song', 'Sum 41'],
  ['Do the Evolution', 'Pearl Jam'],
  ["When I'm Sixty-Four", 'The Beatles'],
  ["Can't Help Falling in Love", 'Elvis Presley'],
  ['Christmas Truce', 'Sabaton'],
  ['To Hell and Back', 'Sabaton'],
  ['The Last Stand', 'Sabaton'],
  ['All Is One', 'Orphaned Land'],
  ['The Cave', 'Orphaned Land'],
  ['Starfighters of Leuchars', 'Gloryhammer'],
  ['Loser, Baby', 'Hazbin Hotel'],
  ['More Than Anything', 'Hazbin Hotel'],
  ['Stolas Sings', 'Helluva Boss'],
  ['Nothing Left to Lose', 'Mandy Moore'],
].map(([title, artist]) => ({ title, artist }));

/** The queries the lookup would send for one file, in Decision 5's order. */
export const queriesForFile = ({ tags, file, folder, parentFolder }) => {
  const queries = [];
  if (tags?.title) {
    queries.push({ source: 'tags', title: cleanName(tags.title), artist: tags.artist, text: cleanName(`${tags.title} ${tags.artist ?? ''}`) });
  }
  for (const [source, name] of [['file name', file], ['folder', folder], ['parent folder', parentFolder]]) {
    if (!name) continue;
    const segments = cleanSegments(name);
    if (segments.length) queries.push({ source, ...splitArtistTitle(segments), text: segments.join(' ') });
  }
  return queries;
};
