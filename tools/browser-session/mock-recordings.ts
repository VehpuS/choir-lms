import type { BrowserContext } from 'playwright';

import type { MockStoredRecording } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';

// The app keeps recordings in IndexedDB (database `choirlms-recordings`: a
// `recordings` store keyed by `id` and a `recording-audio` store keyed by
// `key`), not in localStorage like the rest of the library. This writes the
// records before the app opens the database, once per browser profile (a flag
// in localStorage stops a reload bringing a deleted recording back). Records
// only by default: a seeded recording lists and opens but has no audio chunks.
// With `withTone`, each also gets one chunk of a steady 16-bit tone as long as
// the record says, so it can be played or prepared as a composite stem.
const DATABASE_NAME = 'choirlms-recordings';
const DATABASE_VERSION = 1;
const SEEDED_FLAG = 'mock-recordings-seeded';
const TONE_HZ = 330;
const TONE_AMPLITUDE = 0.3;

/** The page-side script, as a plain string (see `audio-output-tap.ts`). */
const buildSeedScript = (records: MockStoredRecording[], withTone: boolean) => `
(() => {
  if (window.localStorage.getItem(${JSON.stringify(SEEDED_FLAG)})) {
    return;
  }

  const open = indexedDB.open(${JSON.stringify(DATABASE_NAME)}, ${DATABASE_VERSION});

  open.onupgradeneeded = () => {
    open.result.createObjectStore('recordings', { keyPath: 'id' });
    open.result.createObjectStore('recording-audio', { keyPath: 'key' });
  };
  open.onsuccess = () => {
    const withTone = ${JSON.stringify(withTone)};
    const transaction = open.result.transaction(
      ['recordings', 'recording-audio'],
      'readwrite',
    );

    for (const record of ${JSON.stringify(records)}) {
      if (withTone) {
        const samples = new Int16Array(record.sampleCount);

        for (let index = 0; index < samples.length; index += 1) {
          samples[index] = Math.round(
            ${TONE_AMPLITUDE} * 32767 *
              Math.sin((2 * Math.PI * ${TONE_HZ} * index) / record.sampleRate),
          );
        }

        transaction.objectStore('recording-audio').put({
          key: record.id + ':00000000',
          blob: new Blob([samples.buffer]),
        });
        record.chunkCount = 1;
      }

      transaction.objectStore('recordings').put(record);
    }

    transaction.oncomplete = () => {
      open.result.close();
      window.localStorage.setItem(${JSON.stringify(SEEDED_FLAG)}, '1');
    };
  };
})();
`;

export const seedMockRecordings = async (
  context: BrowserContext,
  records: MockStoredRecording[],
  options: { withTone?: boolean } = {},
) => {
  await context.addInitScript(
    buildSeedScript(records, options.withTone ?? false),
  );
};

export type RecordedAudio = {
  /** The record as the app stored it. */
  record: {
    durationMs: number;
    id: string;
    name: string;
    sampleCount: number;
    sampleRate: number;
    status: string;
  };
  /** The audio the app saved for it, as mono samples in -1 to 1. */
  samples: Float32Array;
};

/** The page-side reader, as a plain string (see `audio-output-tap.ts`). */
const READ_SCRIPT = `(async () => {
  const open = indexedDB.open(${JSON.stringify(DATABASE_NAME)});
  const db = await new Promise((resolve) => { open.onsuccess = () => resolve(open.result); });
  const all = (name) => new Promise((resolve) => {
    const request = db.transaction(name).objectStore(name).getAll();
    request.onsuccess = () => resolve(request.result);
  });
  const records = await all('recordings');
  const chunks = (await all('recording-audio')).sort((a, b) => (a.key < b.key ? -1 : 1));
  const out = [];

  for (const record of records) {
    const mine = chunks.filter((chunk) => chunk.key.startsWith(record.id + ':'));
    const samples = [];

    for (const chunk of mine) {
      const view = new Int16Array(await chunk.blob.arrayBuffer());

      for (let index = 0; index < view.length; index += 1) {
        samples.push(view[index] / 32768);
      }
    }

    out.push({
      record: {
        durationMs: record.durationMs, id: record.id, name: record.name,
        sampleCount: record.sampleCount, sampleRate: record.sampleRate, status: record.status,
      },
      samples,
    });
  }

  db.close();

  return out;
})()`;

/**
 * Every recording the app has stored, with its real audio read back from the
 * app's IndexedDB (16-bit chunks, as the recorder wrote them).
 */
export const readRecordedAudio = async (
  page: import('playwright').Page,
): Promise<RecordedAudio[]> => {
  const stored = (await page.evaluate(READ_SCRIPT)) as {
    record: RecordedAudio['record'];
    samples: number[];
  }[];

  return stored.map(({ record, samples }) => ({
    record,
    samples: Float32Array.from(samples),
  }));
};
