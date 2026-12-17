import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { OriginalRecordingLink } from '@org/audio-library-models';

import {
  ORIGINAL_RECORDING_LIMIT_MESSAGE,
  describeOriginalLinkAddStatus,
  describeOriginalRecordingRow,
} from './original-recording-model';

const link = (
  overrides: Partial<OriginalRecordingLink>,
): OriginalRecordingLink => ({
  addedAt: '2026-12-18T00:00:00.000Z',
  id: 'original:1',
  label: 'Recording',
  service: 'web',
  url: 'https://www.example.com/song',
  ...overrides,
});

describe('describeOriginalRecordingRow', () => {
  it('plays a YouTube video here and opens it in YouTube', () => {
    assert.deepEqual(
      describeOriginalRecordingRow(
        link({
          embed: { kind: 'youtube', videoId: 'dQw4w9WgXcQ' },
          service: 'youtube',
        }),
      ),
      {
        canListenHere: true,
        detail: 'YouTube · Plays here',
        openLabel: 'Open in YouTube',
      },
    );
  });

  it('opens a YouTube Music song without a video id in YouTube Music', () => {
    assert.deepEqual(
      describeOriginalRecordingRow(link({ service: 'youtube-music' })),
      {
        canListenHere: false,
        detail: 'YouTube Music · Opens in YouTube Music',
        openLabel: 'Open in YouTube Music',
      },
    );
  });

  it('names a web page by its site', () => {
    const row = describeOriginalRecordingRow(link({}));

    assert.equal(row.detail, 'example.com');
    assert.equal(row.openLabel, 'Open link');
    assert.equal(row.canListenHere, false);
  });
});

describe('describeOriginalLinkAddStatus', () => {
  it('says nothing once added and why otherwise', () => {
    assert.equal(describeOriginalLinkAddStatus('added'), null);
    assert.equal(
      describeOriginalLinkAddStatus('full'),
      ORIGINAL_RECORDING_LIMIT_MESSAGE,
    );
    assert.match(
      describeOriginalLinkAddStatus('duplicate') ?? '',
      /already has that link/,
    );
    assert.match(describeOriginalLinkAddStatus('refused') ?? '', /http/);
  });
});
