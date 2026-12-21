import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createAdjustedLoop,
  createAdjustedTrackSource,
  createDriveAudioSource,
  type DriveAudioSource,
  type NamedLoop,
  type RehearsalLibraryFileLinkNode,
} from '@org/audio-library-models';

import {
  buildLoopRow,
  buildTrackRow,
  formatTrackMetaLabel,
  sumPlaylistDurationMs,
} from './row-builders';

const transform = {
  pitchSemitones: -2,
  speedMultiplier: 0.5,
  tempoSource: 'multiplier' as const,
};
const source = createDriveAudioSource({
  availability: { status: 'available' },
  driveFileId: 'file-1',
  durationMs: 120_000,
  mimeType: 'audio/mpeg',
  name: 'Kyrie.mp3',
});
const adjustedTrack = createAdjustedTrackSource({ source, transform });
const adjustedLoop: NamedLoop = createAdjustedLoop({
  id: 'loop-1',
  name: 'Entrance',
  ownerId: 'owner',
  source,
  startMs: 10_000,
  endMs: 20_000,
  transform,
});

const fileLink = (entityId: string): RehearsalLibraryFileLinkNode => ({
  entityId,
  entityKind: 'track',
  id: `link-${entityId}`,
  parentFolderId: 'root',
});
const trackRow = (item: DriveAudioSource) =>
  buildTrackRow({
    entityNameByKey: new Map(),
    fileLink: fileLink(item.id),
    source: item,
  });
const loopRow = (loop: NamedLoop, loopSource: DriveAudioSource) =>
  buildLoopRow({
    entityNameByKey: new Map(),
    fileLink: { ...fileLink(loop.id), entityKind: 'loop' },
    loop,
    source: loopSource,
  });

describe('adjusted row meta', () => {
  it('leads an adjusted track with its kind and transform, then its scaled duration and source', () => {
    assert.equal(
      trackRow(adjustedTrack).supportingLabel,
      'Adjusted track · 0.50× −2 st · 4:00 · Kyrie.mp3',
    );
  });

  it('leaves an ordinary track meta alone', () => {
    assert.equal(trackRow(source).supportingLabel, '2:00');
    assert.equal(
      formatTrackMetaLabel({
        loopCount: 0,
        source: { durationMs: undefined },
        withDuration: true,
      }),
      'Track',
    );
  });

  it('leads a YouTube video with its kind word', () => {
    assert.equal(
      formatTrackMetaLabel({
        loopCount: 1,
        source: { durationMs: 90000, mimeType: 'video/x-youtube' },
        withDuration: true,
      }),
      'YouTube · 1:30 · 1 loop',
    );
  });

  it('keeps an adjusted track identifiable while Drive access is missing', () => {
    const unavailable = (item: DriveAudioSource): DriveAudioSource => ({
      ...item,
      availability: {
        status: 'unavailable',
        message: 'Reconnect Google Drive',
      },
    });

    assert.equal(
      trackRow(unavailable(adjustedTrack)).supportingLabel,
      'Track unavailable · Adjusted track · 0.50× −2 st · Kyrie.mp3',
    );
    assert.equal(
      trackRow(unavailable(source)).supportingLabel,
      'Track unavailable',
    );
  });

  it('shows an adjusted loop its scaled length, transform and source', () => {
    assert.equal(
      loopRow(adjustedLoop, source).supportingLabel,
      '0:10–0:20 · 0:20 · 0.50× −2 st · Kyrie.mp3',
    );
  });

  it('totals a playlist by the scaled durations of its adjusted items', () => {
    const totalMs = sumPlaylistDurationMs({
      loopsById: new Map([[adjustedLoop.id, adjustedLoop]]),
      playlist: {
        items: [
          { kind: 'track', sourceId: adjustedTrack.id },
          { kind: 'loop', loopId: adjustedLoop.id, sourceId: source.id },
        ],
      } as never,
      sourcesById: new Map([[adjustedTrack.id, adjustedTrack]]),
    });

    assert.equal(totalMs, 240_000 + 20_000);
  });
});
