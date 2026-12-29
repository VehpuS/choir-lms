import {
  CURRENT_LIBRARY_BUNDLE_FORMAT_VERSION,
  YOUTUBE_MIME_TYPE,
} from '@org/audio-library-models';

const CREATED_AT = '2027-01-10T09:00:00.000Z';

/** One of each kind of entry. Ids of Drive files and videos are placeholders. */
export const LIBRARY_FILE_EXAMPLE = {
  formatVersion: CURRENT_LIBRARY_BUNDLE_FORMAT_VERSION,
  createdAt: CREATED_AT,
  author: { name: 'Spring concert helper' },
  scope: { kind: 'folder', name: 'Spring concert' },
  sources: [
    {
      id: 'track-soprano',
      name: 'Dona nobis pacem, soprano',
      driveFileId: 'DRIVE_FILE_ID_OF_THE_SOPRANO_TRACK',
      mimeType: 'audio/mpeg',
      durationMs: 150000,
      tags: ['Spring concert', 'Soprano'],
      lyrics: {
        text: 'Dona nobis pacem.',
        origin: 'typed',
        updatedAt: CREATED_AT,
      },
      markers: [
        {
          id: 'marker-second-voice',
          name: 'Second voice enters',
          positionMs: 32000,
          createdAt: CREATED_AT,
        },
      ],
      sheetMusic: [
        {
          id: 'score-dona',
          label: 'Full score',
          format: 'pdf',
          location: {
            kind: 'url',
            url: 'https://example.com/dona-nobis-pacem.pdf',
          },
          addedAt: CREATED_AT,
        },
      ],
      originalLinks: [
        {
          id: 'link-dona',
          label: 'A performance',
          url: 'https://www.youtube.com/watch?v=VIDEO_ID_02',
          addedAt: CREATED_AT,
        },
      ],
      intro: {
        leadIn: { kind: 'count', unit: 'bars', length: 1 },
        tempo: { bpm: 84, beatsPerBar: 3, beatUnit: 4 },
      },
      createdAt: CREATED_AT,
    },
    {
      id: 'track-alto',
      name: 'Dona nobis pacem, alto',
      driveFileId: 'DRIVE_FILE_ID_OF_THE_ALTO_TRACK',
      mimeType: 'audio/mpeg',
      createdAt: CREATED_AT,
    },
    {
      id: 'track-video',
      name: 'Dona nobis pacem, whole choir',
      mimeType: YOUTUBE_MIME_TYPE,
      youtubeVideoId: 'VIDEO_ID_01',
      createdAt: CREATED_AT,
    },
  ],
  folders: [
    {
      id: 'folder-dona',
      name: 'Dona nobis pacem',
      parentFolderId: null,
      createdAt: CREATED_AT,
    },
  ],
  loops: [
    {
      id: 'loop-entry',
      name: 'Second voice',
      sourceId: 'track-soprano',
      startMs: 30000,
      endMs: 48000,
      transform: {
        speedMultiplier: 0.8,
        pitchSemitones: 0,
        tempoSource: 'multiplier',
      },
      createdAt: CREATED_AT,
    },
  ],
  composites: [
    {
      id: 'mix-dona',
      name: 'Dona nobis pacem, both voices',
      stems: [
        {
          id: 'stem-soprano',
          trackId: 'track-soprano',
          name: 'Soprano',
          mine: true,
        },
        { id: 'stem-alto', trackId: 'track-alto', name: 'Alto', mine: false },
      ],
      createdAt: CREATED_AT,
    },
  ],
  playlists: [
    {
      id: 'playlist-week-1',
      name: 'Week 1',
      items: [
        {
          id: 'item-1',
          kind: 'track',
          sourceId: 'track-video',
          title: 'Dona nobis pacem, whole choir',
          sortIndex: 0,
        },
        {
          id: 'item-2',
          kind: 'loop',
          sourceId: 'track-soprano',
          loopId: 'loop-entry',
          title: 'Second voice',
          sortIndex: 1,
        },
        {
          id: 'item-3',
          kind: 'composite',
          sourceId: 'mix-dona',
          title: 'Dona nobis pacem, both voices',
          sortIndex: 2,
        },
      ],
      createdAt: CREATED_AT,
    },
  ],
  fileLinks: [
    {
      id: 'place-1',
      entityKind: 'track',
      entityId: 'track-soprano',
      parentFolderId: 'folder-dona',
    },
    {
      id: 'place-2',
      entityKind: 'track',
      entityId: 'track-alto',
      parentFolderId: 'folder-dona',
    },
    {
      id: 'place-3',
      entityKind: 'track',
      entityId: 'track-video',
      parentFolderId: 'folder-dona',
    },
    {
      id: 'place-4',
      entityKind: 'loop',
      entityId: 'loop-entry',
      parentFolderId: 'folder-dona',
    },
    {
      id: 'place-5',
      entityKind: 'composite',
      entityId: 'mix-dona',
      parentFolderId: 'folder-dona',
    },
    {
      id: 'place-6',
      entityKind: 'playlist',
      entityId: 'playlist-week-1',
      parentFolderId: null,
    },
  ],
} as const;
