import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { SheetMusicSource } from '@org/audio-library-models';

import type {
  SheetMusicLoadResult,
  SheetMusicLoader,
} from '../sheet-music/sheet-music-loader';
import {
  findIntroScoreTone,
  partPreferencesOf,
  pickToneScores,
} from './intro-score-tone';

const part = (id: string, name: string, body: string) => ({ body, id, name });

const score = (parts: ReturnType<typeof part>[]) => `<?xml version="1.0"?>
<score-partwise version="4.0">
  <part-list>${parts
    .map(
      ({ id, name }) =>
        `<score-part id="${id}"><part-name>${name}</part-name></score-part>`,
    )
    .join('')}</part-list>
  ${parts
    .map(
      ({ body, id }) =>
        `<part id="${id}"><measure number="1">${body}</measure></part>`,
    )
    .join('\n')}
</score-partwise>`;

const note = (step: string, octave: number) =>
  `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>4</duration><voice>1</voice></note>`;

const SATB = score([
  part('P1', 'Soprano', note('E', 5)),
  part('P2', 'Alto', note('A', 3)),
]);

const source = (
  id: string,
  format: SheetMusicSource['format'],
): SheetMusicSource => ({
  addedAt: '2026-12-12T00:00:00.000Z',
  format,
  id,
  label: id,
  location: { kind: 'url', url: `https://example.com/${id}` },
});

const loaderOf = (results: Record<string, SheetMusicLoadResult>) => {
  const loaded: string[] = [];
  const loader: SheetMusicLoader = {
    load: (requested) => {
      loaded.push(requested.id);
      return Promise.resolve(
        results[requested.id] ?? { reason: 'not-found', status: 'failed' },
      );
    },
  };

  return { loaded, loader };
};

const musicXml = (text: string): SheetMusicLoadResult => ({
  bytes: new TextEncoder().encode(text),
  format: 'musicxml',
  isCompressed: false,
  status: 'loaded',
});

describe('the starting note from a track score', () => {
  it('reads MusicXML before MIDI and skips PDFs and links', () => {
    const picked = pickToneScores([
      source('pdf', 'pdf'),
      source('midi', 'midi'),
      source('xml', 'musicxml'),
      source('link', 'link'),
    ]);

    assert.deepEqual(
      picked.map(({ id }) => id),
      ['xml', 'midi'],
    );
  });

  it('suggests the first note of the singer part and names it', async () => {
    const { loader } = loaderOf({ xml: musicXml(SATB) });
    const tone = await findIntroScoreTone({
      loader,
      partPreferences: ['Alto'],
      sources: [source('xml', 'musicxml')],
    });

    assert.deepEqual(tone, {
      label: "Alto's first note in the score",
      midi: 57,
    });
  });

  it('moves on to the next score when one cannot be read', async () => {
    const { loaded, loader } = loaderOf({ second: musicXml(SATB) });
    const tone = await findIntroScoreTone({
      loader,
      partPreferences: [],
      sources: [source('first', 'musicxml'), source('second', 'musicxml')],
    });

    assert.deepEqual(loaded, ['first', 'second']);
    assert.equal(tone?.label, "Soprano's first note in the score");
  });

  it('gives nothing when no score has a note', async () => {
    const { loader } = loaderOf({ xml: musicXml('<html></html>') });

    assert.equal(
      await findIntroScoreTone({
        loader,
        partPreferences: [],
        sources: [source('xml', 'musicxml'), source('pdf', 'pdf')],
      }),
      null,
    );
  });

  it('stops when the sheet closes during a read', async () => {
    const controller = new AbortController();
    const loader: SheetMusicLoader = {
      load: () => {
        controller.abort();
        return Promise.resolve(musicXml(SATB));
      },
    };

    assert.equal(
      await findIntroScoreTone({
        loader,
        partPreferences: [],
        signal: controller.signal,
        sources: [source('xml', 'musicxml')],
      }),
      null,
    );
  });

  it('puts the last opened part after the chosen parts', () => {
    assert.deepEqual(
      partPreferencesOf({ latestPart: 'Tenor', parts: ['Alto'] }),
      ['Alto', 'Tenor'],
    );
    assert.deepEqual(
      partPreferencesOf({ latestPart: 'Alto', parts: ['Alto'] }),
      ['Alto'],
    );
  });
});
