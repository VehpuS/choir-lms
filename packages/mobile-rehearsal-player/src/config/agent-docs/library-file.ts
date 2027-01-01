import {
  CURRENT_LIBRARY_BUNDLE_FORMAT_VERSION,
  MAX_LYRICS_LENGTH,
  MAX_MARKER_NAME_LENGTH,
  MAX_ORIGINAL_RECORDING_LINKS,
  MAX_SHEET_MUSIC_SOURCES,
  MAX_SPEED_MULTIPLIER,
  MAX_TRACK_MARKERS,
  MIN_SPEED_MULTIPLIER,
  YOUTUBE_MIME_TYPE,
} from '@org/audio-library-models';

/**
 * What `library-file.md` says about the file an agent can write for
 * `Import shared library` (openspec/changes/agent-access, Decision 6). The
 * example and the field lists are checked against the app's own parser by
 * `library-file.spec.ts`: a field listed as required that the parser doesn't
 * need, or the other way round, fails there.
 */

export type LibraryFileEntry = {
  /** Where the example has one, from the top of the file. */
  path: readonly (number | string)[];
  title: string;
  /** Where the entry goes, or when to use it. */
  intro: string;
  required: Readonly<Record<string, string>>;
  optional: Readonly<Record<string, string>>;
  /** Optional fields the example shows on another entry; the text says what they hold. */
  alsoTakes?: readonly string[];
};

const ID_TEXT = 'Your own name for it, used once in this list.';
const CREATED_TEXT = 'When it was made.';
const TAGS_TEXT =
  'A list of short words the person can filter by. Tracks, loops, playlists and folders can have them; mixes cannot.';

export const LIBRARY_FILE_ENTRIES: readonly LibraryFileEntry[] = [
  {
    path: [],
    title: 'The file',
    intro: 'One JSON object.',
    required: {
      formatVersion: `Always \`${CURRENT_LIBRARY_BUNDLE_FORMAT_VERSION}\`.`,
      sources: 'The list of tracks. It can be empty.',
    },
    optional: {
      author:
        'An object with `name`: who prepared the file. The preview shows it. Leave email addresses out.',
      scope:
        'An object with `kind` set to `folder` and `name`: what the file is for. The new folder in the library is named after it.',
      folders: 'The list of folders.',
      fileLinks: 'The list that says which folder each item is in.',
      loops: 'The list of loops.',
      composites: 'The list of mixes.',
      playlists: 'The list of playlists.',
    },
  },
  {
    path: ['sources', 0],
    title: 'A Google Drive track',
    intro:
      'In `sources`. The audio stays in Drive; the file only points to it.',
    required: {
      id: ID_TEXT,
      name: 'The name the person sees.',
      driveFileId:
        "The id of the audio file: in its address in Drive, the part after `/d/` or `id=`, up to the next `/`, `?` or `&`. The person's own Google account must be able to open the file.",
    },
    optional: {
      mimeType:
        'The type Drive gives the file, such as `audio/mpeg`. Leave it out if you do not know it.',
      durationMs: 'The length.',
      tags: TAGS_TEXT,
      lyrics: 'See below.',
      markers: `A list, at most ${MAX_TRACK_MARKERS}. See below.`,
      sheetMusic: `A list of links to scores, at most ${MAX_SHEET_MUSIC_SOURCES}. See below.`,
      originalLinks: `A list of links to an original recording, at most ${MAX_ORIGINAL_RECORDING_LINKS}. See below.`,
      intro: 'What plays before the track starts. See below.',
    },
  },
  {
    path: ['sources', 2],
    title: 'A YouTube track',
    intro:
      'In `sources`. It plays without a Google account. It can also have `tags`, `lyrics`, `markers`, `sheetMusic` and `originalLinks`, as a Drive track does.',
    alsoTakes: ['tags', 'lyrics', 'markers', 'sheetMusic', 'originalLinks'],
    required: {
      id: ID_TEXT,
      name: 'The name the person sees.',
      mimeType: `Always \`${YOUTUBE_MIME_TYPE}\`.`,
      youtubeVideoId:
        "The video's id: the 11 characters after `v=` or `youtu.be/` in its address. A start time in the address is not kept.",
    },
    optional: {},
  },
  {
    path: ['sources', 0, 'lyrics'],
    title: 'Lyrics',
    intro: 'In `lyrics` of a track.',
    required: {
      text: `The words, with a line break after each line. At most ${MAX_LYRICS_LENGTH} characters; the rest is cut.`,
      origin: 'Always `typed`.',
      updatedAt: 'When they were written down.',
    },
    optional: {},
  },
  {
    path: ['sources', 0, 'markers', 0],
    title: 'A marker',
    intro: 'In `markers` of a track or a mix: a place to jump to.',
    required: {
      id: ID_TEXT,
      positionMs: 'Where it is in the recording.',
      createdAt: CREATED_TEXT,
    },
    optional: {
      name: `What is there. At most ${MAX_MARKER_NAME_LENGTH} characters.`,
    },
  },
  {
    path: ['sources', 0, 'sheetMusic', 0],
    title: 'A score',
    intro: 'In `sheetMusic` of a track or a mix.',
    required: {
      id: ID_TEXT,
      label: 'The name the person sees.',
      format:
        'One of `pdf`, `musicxml`, `midi`, `musescore` or `link`. The last two open outside the app.',
      location:
        'Either `kind` set to `url` with the `url`, or `kind` set to `drive` with the `fileId` and `name` of a file in Drive.',
      addedAt: 'When it was added.',
    },
    optional: {},
  },
  {
    path: ['sources', 0, 'originalLinks', 0],
    title: 'A link to an original recording',
    intro: 'In `originalLinks` of a track.',
    required: {
      id: ID_TEXT,
      url: 'The address of a page on YouTube, Spotify or any other site.',
      addedAt: 'When it was added.',
    },
    optional: { label: 'The name the person sees.' },
  },
  {
    path: ['sources', 0, 'intro'],
    title: 'An intro',
    intro: 'In `intro` of a track or a loop. Leave it out unless asked for.',
    required: {},
    optional: {
      leadIn:
        'Either `kind` set to `silent` with `seconds`, or `kind` set to `count` with `unit` (`bars` or `beats`) and `length`.',
      tempo:
        'What a count needs: `bpm`, `beatsPerBar` and `beatUnit`. Do not guess it.',
    },
  },
  {
    path: ['folders', 0],
    title: 'A folder',
    intro: 'In `folders`.',
    required: {
      id: ID_TEXT,
      name: 'The name the person sees.',
      parentFolderId:
        'The `id` of the folder it is in, or `null` for one directly in the new folder. Write the field even when it is `null`.',
    },
    optional: { tags: TAGS_TEXT },
  },
  {
    path: ['loops', 0],
    title: 'A loop',
    intro: 'In `loops`: a part of a track to repeat.',
    required: {
      id: ID_TEXT,
      name: 'The name the person sees.',
      sourceId: 'The `id` of its track.',
      startMs: 'Where it starts in the recording.',
      endMs: 'Where it ends, after the start.',
    },
    optional: {
      transform: `How it plays: \`speedMultiplier\` (1 is normal, from ${MIN_SPEED_MULTIPLIER} to ${MAX_SPEED_MULTIPLIER}), \`pitchSemitones\` (0 is normal; Drive tracks only) and \`tempoSource\`, always \`multiplier\`.`,
      tags: TAGS_TEXT,
      createdAt: CREATED_TEXT,
    },
  },
  {
    path: ['composites', 0],
    title: 'A mix',
    intro:
      'In `composites`: Drive tracks of the same song, one for each voice, that start together. The person can mute each voice or make it louder. YouTube tracks cannot be in a mix. A mix can also have `markers` and `sheetMusic` of its own; it does not show those of its tracks, so repeat a marker there if the person will practise with the mix.',
    alsoTakes: ['markers', 'sheetMusic'],
    required: {
      id: ID_TEXT,
      name: 'The name the person sees.',
      stems: 'The list of voices, at least two.',
    },
    optional: { createdAt: CREATED_TEXT },
  },
  {
    path: ['composites', 0, 'stems', 0],
    title: 'A voice in a mix',
    intro: 'In `stems` of a mix.',
    required: { id: ID_TEXT, trackId: 'The `id` of its track.' },
    optional: {
      name: 'The name of the voice.',
      mine: '`true` for the voice the person sings, on one voice at most.',
    },
  },
  {
    path: ['playlists', 0],
    title: 'A playlist',
    intro: 'In `playlists`.',
    required: { id: ID_TEXT, name: 'The name the person sees.' },
    optional: {
      items: 'What it plays, in order.',
      tags: TAGS_TEXT,
      createdAt: CREATED_TEXT,
    },
  },
  {
    path: ['playlists', 0, 'items', 1],
    title: 'An item in a playlist',
    intro: 'In `items` of a playlist.',
    required: {
      id: ID_TEXT,
      kind: '`track`, `loop` or `composite` (a mix).',
      sourceId:
        'The `id` of the track or the mix. For a loop, the `id` of the track it belongs to.',
      loopId:
        'For a loop only, where it is required: its `id`. Leave it out for the others.',
    },
    optional: {
      title: 'The name the playlist shows. Give the same name as the item.',
      sortIndex: 'Its place: 0, 1, 2 and so on.',
    },
  },
  {
    path: ['fileLinks', 0],
    title: 'A place in a folder',
    intro:
      'In `fileLinks`: puts one track, loop, mix or playlist in a folder. Give every item one, or it lands at the top of the library, outside the new folder.',
    required: {
      id: ID_TEXT,
      entityKind: '`track`, `loop`, `composite` or `playlist`.',
      entityId: 'The `id` of the item.',
      parentFolderId:
        'The `id` of the folder, or `null` for the new folder itself. Write the field even when it is `null`.',
    },
    optional: {},
  },
];

/** How to hand the file over. Words in backquotes are the app's own labels. */
export const LIBRARY_FILE_STEPS: readonly string[] = [
  'Give the person the file, to save on the device where they use the app or in their own Google Drive, in any folder. If they agree, you can save it in their Drive yourself.',
  'In the app, open the account menu, press `Back up and import` and choose `Import shared library`.',
  'Choose `From this device` and pick the file. It needs no account. A file in Drive is listed below it by its name, once Google Drive is connected.',
  'The preview counts what will be added, what the person already has, and what could not be read. Nothing is added yet.',
  'If something could not be read, stop, correct the file and start again.',
  'The person presses `Choose where to add it` and picks a folder. Everything goes into a new folder there.',
];

export const LIBRARY_FILE_RULES: readonly string[] = [
  'Times are whole milliseconds from the start of the recording. Dates are in ISO 8601, such as `2027-01-10T09:00:00.000Z`.',
  'An `id` is any text, used once in its list. The app gives every item an id of its own when it is imported.',
  'An entry without a required field, or that points to an `id` that is not in the file, is skipped. The app ignores fields it does not know.',
  'Importing only adds. A track the person already has, by its Drive file or its video, is used again and not added twice. Loops, mixes and playlists are added again each time, so import a corrected file only if the first one was not added.',
  'To add something later, write a new file with only the new items, and list the tracks they use in `sources` again.',
  'Drive tracks are added even before Google Drive is connected. They play once the person connects it, with nothing more to add.',
  'Do not invent a Drive file id, a video id, a time or a tempo. Take them from the person, their Drive or a page they gave you, and leave out what you do not know.',
  'Take lyrics and scores only from the person, or from a source they name and may use.',
  'Leave out email addresses, and anything about other people that the library does not need.',
  'Backups the app wrote can also hold recordings, adjusted copies of tracks and scores saved without a track. Do not write those yourself.',
];
