import { formatByteSize } from '../../packages/mobile-rehearsal-player/src/app/library/offline/format-byte-size';
import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { createMockMediaGate } from './mock-media-gate';
import { buildToneMedia } from './mock-media';
import { waitForTrack } from './page-helpers';
import { runScenario } from './scenario-runner';

// background-offline-saves stage 3b: a big file a save stopped part way
// continues from its stored part. The scenario seeds what a stopped save
// leaves behind (the first 4 MB of the file in the part-way store and the
// unfinished save record), reloads, and checks the save asks Drive only for
// the rest, shows the stored part in the storage figures while it waits, and
// keeps the whole file.
const WAIT_MS = 10_000;
const RESUME_WAIT_MS = 25_000;
// About 10 MB at the mock tone's 22 kHz, over the 8 MB resumable size.
const TONE_SECONDS = 240;
const STORED_BYTES = 4 * 1024 * 1024;

const source = buildMockSource('Tenor Part', {
  durationMs: TONE_SECONDS * 1000,
});
const media = buildToneMedia({ seconds: TONE_SECONDS });
const gate = createMockMediaGate();

gate.hold(source.driveFileId);

void runScenario({
  // Kept files and stored parts are Blobs in IndexedDB, which Playwright's
  // WebKit cannot store (see `drive-offline-and-session`).
  requires: ['chromium', 'firefox'],
  drive: {
    media: { [source.driveFileId]: media },
    mediaGate: gate,
    state: 'authorized',
  },
  library: { playlists: [], sources: [source] },
  steps: async ({ page, pass, shot }) => {
    await waitForTrack(page, 'Tenor Part');

    await page.evaluate(
      async ({ base64, driveFileId, name, version }) => {
        const bytes = Uint8Array.from(atob(base64), (char) =>
          char.charCodeAt(0),
        );
        const database = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open('choirlms-offline-partials', 1);

          request.onupgradeneeded = () => {
            request.result.createObjectStore('files', {
              keyPath: 'driveFileId',
            });
            request.result.createObjectStore('parts', { keyPath: 'key' });
          };
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });

        await new Promise<void>((resolve, reject) => {
          const transaction = database.transaction(
            ['files', 'parts'],
            'readwrite',
          );

          transaction.objectStore('parts').put({
            blob: new Blob([bytes]),
            key: `${driveFileId}:0`,
          });
          transaction.objectStore('files').put({
            driveFileId,
            partCount: 1,
            receivedBytes: bytes.byteLength,
            version,
          });
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
        });
        database.close();
        localStorage.setItem(
          'choirlms.offline-save-queue.v1',
          JSON.stringify({
            carried: {
              failures: [],
              kept: 0,
              keptBytes: 0,
              scoresSkippedFileIds: [],
            },
            files: [{ driveFileId, name }],
            heartbeatAt: 0,
            isPausedByUser: false,
            ownerId: 'stopped-tab',
            version: 1,
          }),
        );
      },
      {
        base64: Buffer.from(media.body.subarray(0, STORED_BYTES)).toString(
          'base64',
        ),
        driveFileId: source.driveFileId,
        name: source.name,
        version: source.modifiedTime ?? '',
      },
    );

    await page.reload();
    await waitForTrack(page, 'Tenor Part');
    await page
      .getByText('Resumed saving offline · 0 of 1', { exact: true })
      .waitFor({ timeout: RESUME_WAIT_MS });

    // The stored part is read before Drive is asked, so wait for the ask.
    const findRequest = () =>
      gate.requests.find((each) => each.fileId === source.driveFileId);
    const askedBy = Date.now() + WAIT_MS;

    while (!findRequest() && Date.now() < askedBy) {
      await page.waitForTimeout(100);
    }

    const request = findRequest();

    if (request?.range !== `bytes=${STORED_BYTES}-`) {
      throw new Error(
        `the save asked for ${request?.range ?? 'the whole file'}, not the rest`,
      );
    }

    pass('A part-way file asks Drive only for the rest');

    await page
      .getByLabel('Open Drive session menu')
      .filter({ visible: true })
      .click();
    await page.getByText('Offline files', { exact: true }).click();
    await page
      .getByText('Part-way downloads: 4.0 MB', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('1-part-way');
    pass('The storage figures show the stored part');

    gate.release(source.driveFileId);
    await page
      .getByText('Part-way downloads: 4.0 MB', { exact: true })
      .waitFor({ state: 'detached', timeout: WAIT_MS });

    // The kept size is the whole file's, so the stored part was joined.
    await page
      .getByText(`${formatByteSize(media.body.byteLength)} kept`, {
        exact: true,
      })
      .waitFor({ timeout: WAIT_MS });

    await page.getByLabel('Close offline files').click();
    await page
      .getByText('1 file kept offline.', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('2-kept');

    const fileRequests = gate.requests.filter(
      (each) => each.fileId === source.driveFileId,
    );

    if (fileRequests.length !== 1) {
      throw new Error(`the file was asked for ${fileRequests.length} times`);
    }

    pass('The file is kept whole and the stored part is dropped');
  },
});
