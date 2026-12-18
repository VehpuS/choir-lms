import {
  buildMockComposite,
  buildMockRecording,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';
import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// Recording stems on a composite (composite-recording-stems): add a take from
// the Mix panel, hear it lined up with its track (it is prepared from the
// take's own audio), add another from the take's row in Recordings, and see a
// deleted take flagged in the Mix panel. Each change is checked on screen and
// in what the app saved.
const OWNER = 'local-device-user';
const COMPOSITES_KEY = `choirlms:practice:composites:${OWNER}`;
const WAIT_MS = 5000;
const LOAD_MS = 15_000;
const TONE_SECONDS = 20;
const TAKE_MS = 6000;
const SUNG_FROM_MS = 2000;

type StoredComposite = {
  name: string;
  stems: {
    mine: boolean;
    name: string;
    offsetMs: number;
    recording?: { id: string };
  }[];
};

const alto = buildMockSource('Alto Part');
const soprano = buildMockSource('Soprano Part');
const tenor = buildMockSource('Tenor Part');
const kyrie = buildMockComposite('Kyrie mix', [
  { source: soprano, mine: true },
  { source: alto },
]);
const take = (
  id: string,
  name: string,
  source = alto,
  shaping = { rate: 1, pitchSemitones: 0 },
) =>
  buildMockRecording(source, {
    id,
    name,
    durationMs: TAKE_MS,
    shaping,
    timeline: [
      {
        recordingStartMs: 0,
        recordingEndMs: TAKE_MS,
        trackStartMs: SUNG_FROM_MS,
        held: false,
      },
    ],
  });
const take1 = take('take-1', 'Take 1');
const take2 = take('take-2', 'Take 2');
const slowTake = take('take-slow', 'Slow take', alto, {
  rate: 0.8,
  pitchSemitones: 0,
});
const tenorTake = take('take-tenor', 'Tenor take', tenor);
const tone = buildToneMedia({ seconds: TONE_SECONDS });

/** Whether the app prepared a stem from this recording's audio. */
const PREPARED_SCRIPT = (recordingId: string) => `(async () => {
  const open = indexedDB.open('choirlms-prepared-stems');
  const db = await new Promise((resolve, reject) => {
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  const records = await new Promise((resolve) => {
    const request = db.transaction('prepared-stems').objectStore('prepared-stems').getAll();
    request.onsuccess = () => resolve(request.result);
  });

  db.close();

  return records.some(
    (record) =>
      record.contentVersion === ${JSON.stringify(`recording:${recordingId}`)} &&
      record.status === 'complete' &&
      record.sampleCount > 0,
  );
})()`;

void runScenario({
  // Composites keep prepared stems as Blobs in IndexedDB, which Playwright's
  // WebKit cannot store (see composites.scenario.ts).
  requires: ['chromium', 'firefox'],
  drive: {
    media: {
      [alto.driveFileId]: tone,
      [soprano.driveFileId]: tone,
      [tenor.driveFileId]: tone,
    },
    state: 'authorized',
  },
  library: {
    composites: [kyrie],
    playlists: [],
    sources: [alto, soprano, tenor],
  },
  recordings: [take1, take2, slowTake, tenorTake],
  recordingsWithTone: true,
  steps: async ({ page, pass, session, shot }) => {
    const saved = async () =>
      (
        (await session.readStored<StoredComposite[]>(COMPOSITES_KEY)) ?? []
      ).find((composite) => composite.name === 'Kyrie mix');
    const stemOf = async (recordingId: string) =>
      (await saved())?.stems.find((stem) => stem.recording?.id === recordingId);
    const closeNotice = async () => {
      await page
        .getByText('Added as a stem', { exact: true })
        .waitFor({ timeout: WAIT_MS });
      await page
        .getByText('Added as a stem', { exact: true })
        .waitFor({ state: 'detached', timeout: WAIT_MS });
    };
    const playKyrie = async () => {
      await page.getByText('Composites', { exact: true }).first().click();
      await page.getByText('Kyrie mix', { exact: true }).first().click();
      await page
        .getByLabel(/^Now playing: Kyrie mix/)
        .first()
        .waitFor({ timeout: LOAD_MS });
      await page.getByText(/^Playing · /).waitFor({ timeout: LOAD_MS });
      await page
        .getByLabel(/^Now playing: Kyrie mix/)
        .first()
        .click();
    };
    // Tapping the composite's row while it plays only pauses it, and closing
    // the playback sheet keeps it playing. Starting another track first makes
    // the next tap load the composite again, with its new stems.
    const replayKyrie = async () => {
      await page.getByText('Tracks', { exact: true }).first().click();
      await page.getByText('Tenor Part', { exact: true }).first().click();
      await page
        .getByLabel(/^Now playing: Tenor Part/)
        .first()
        .waitFor({ timeout: LOAD_MS });
      await playKyrie();
    };
    const dismissPlayback = async () => {
      await page.getByLabel('Dismiss playback').click();
      await page
        .getByLabel(/^Mute /)
        .first()
        .waitFor({ state: 'detached', timeout: WAIT_MS });
    };

    await waitForTrack(page, 'Alto Part').catch(() => undefined);
    await playKyrie();
    await page.getByLabel('Mute Alto Part').waitFor({ timeout: LOAD_MS });

    // The Mix panel's picker lists the takes of the composite's tracks.
    await page.getByLabel('Add recording as stem').click();
    await page
      .getByText('Add a recording', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Add Take 1 as a stem').waitFor({ timeout: WAIT_MS });
    await page
      .getByText(/Recorded at a different speed or key/)
      .waitFor({ timeout: WAIT_MS });

    if ((await page.getByLabel('Add Tenor take as a stem').count()) > 0) {
      throw new Error('a take of a track not in the composite was offered');
    }

    await shot('1-recording-picker');
    pass(
      'Add recording as stem lists the takes of its tracks and greys a slowed one',
    );

    await page.getByLabel('Add Take 1 as a stem').click();
    await waitUntil(
      async () => (await stemOf(take1.id)) !== undefined,
      'the take was not saved as a stem',
    );

    const added = await stemOf(take1.id);

    if (
      added?.name !== 'Alto Part (Take 1)' ||
      added.offsetMs !== SUNG_FROM_MS ||
      !added.mine
    ) {
      throw new Error(`the stem was saved as ${JSON.stringify(added)}`);
    }

    await page.getByText(/next time it starts/).waitFor({ timeout: WAIT_MS });
    await shot('2-added-notice');
    await closeNotice();
    await page
      .getByLabel('Mute Alto Part (Take 1)')
      .waitFor({ timeout: WAIT_MS });
    pass(
      'The take joins as Alto Part (Take 1), lined up 2 s in and marked as your part',
    );

    // From the next start it plays, prepared from the take's own audio.
    await dismissPlayback();
    await replayKyrie();
    await page
      .getByLabel('Mute Alto Part (Take 1)')
      .waitFor({ timeout: LOAD_MS });
    await waitUntil(
      async () => (await page.evaluate(PREPARED_SCRIPT(take1.id))) === true,
      'the take was not prepared from its audio',
    );
    await page.getByLabel('Mute Alto Part (Take 1)').click();
    await page
      .locator('[aria-label="Mute Alto Part (Take 1)"][aria-pressed="true"]')
      .waitFor({ timeout: WAIT_MS });
    await shot('3-playing-with-take');
    pass('The next start plays the take from its own audio, and it mutes');

    // A take's row in Recordings offers the composites that hold its track.
    await dismissPlayback();
    await page.getByText('Recordings', { exact: true }).first().click();
    await page.getByLabel('Options for Take 2').click();
    await page.getByText('Add to composite', { exact: true }).last().click();
    await page
      .getByText('Add to which composite?', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('4-composite-picker');
    await page.getByLabel('Add to Kyrie mix').click();
    await waitUntil(
      async () => (await stemOf(take2.id)) !== undefined,
      'the take was not added from its row',
    );
    await closeNotice();
    pass('Add to composite on a take’s row adds it to the chosen composite');

    // Deleting a take leaves its stem flagged in the Mix panel.
    await page.getByLabel('Options for Take 1').click();
    await page.getByText('Delete', { exact: true }).last().click();
    await page
      .getByRole('button', { name: /^Delete/ })
      .last()
      .click();
    await page
      .getByLabel(/^Take 1\./)
      .waitFor({ state: 'detached', timeout: WAIT_MS });
    await replayKyrie();
    await page
      .getByText('Recording deleted', { exact: true })
      .waitFor({ timeout: LOAD_MS });
    await page
      .getByLabel('Re-link Alto Part (Take 1)')
      .waitFor({ timeout: WAIT_MS });
    await shot('5-recording-deleted');
    pass('A deleted take shows as Recording deleted, with Re-link and Remove');
  },
});
