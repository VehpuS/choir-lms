import { mkdirSync, writeFileSync } from 'node:fs';

import type { Page } from 'playwright';

import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// The debug log: off until turned on in Settings > Debug log; while on, a mark
// bar on every screen and an event log of what the app does, which can be
// downloaded as JSON. Played here: audio session changes, the microphone and
// the player of a track with pitch detection on, then the file is read and
// checked, including that it holds no track names.
const WAIT_MS = 8000;
const TONE_SECONDS = 20;

const alto = buildMockSource('Alto Part', {
  durationMs: TONE_SECONDS * 1000,
});

type LogEntry = {
  t: number;
  session: number;
  area: string;
  event: string;
  data?: Record<string, unknown>;
};
type LogFile = {
  format: string;
  environment: { userAgent: string };
  header: { audio?: { player?: string } };
  entries: LogEntry[];
};

const openDebugLog = async (page: Page) => {
  await page.getByLabel('Open Drive session menu').first().click();
  await page.getByText('Settings', { exact: true }).click();
  await page.getByText('Debug log', { exact: true }).first().click();
  await page
    .getByLabel('Record a debug log', { exact: true })
    .waitFor({ timeout: WAIT_MS });
};

const closeSettings = async (page: Page) => {
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
};

const turnOnPitchDetection = async (page: Page) => {
  await page.getByLabel('Practice tools', { exact: true }).click();
  await page.getByLabel('Pitch detection, off').click();
  await page.getByLabel('Pitch detection, on').waitFor({ timeout: WAIT_MS });
  await page
    .getByLabel('Close practice tools')
    .first()
    .click({ timeout: 2000 })
    .catch(() => undefined);
};

void runScenario({
  drive: {
    media: { [alto.driveFileId]: buildToneMedia({ seconds: TONE_SECONDS }) },
    state: 'authorized',
  },
  library: { playlists: [], sources: [alto] },
  microphone: true,
  requires: ['chromium'],
  steps: async ({ page, pass, shot }) => {
    await waitForTrack(page, 'Alto Part');

    // Off by default: no mark bar, nothing held.
    await openDebugLog(page);
    await page.getByText('0 events held').waitFor({ timeout: WAIT_MS });

    if ((await page.getByLabel('Debug log marks').count()) > 0) {
      throw new Error('the mark bar shows while recording is off');
    }

    pass('Recording is off by default, with no mark bar and no events');

    // Turn it on: events arrive and the mark bar shows on every screen.
    await page.getByLabel('Record a debug log', { exact: true }).click();
    await waitUntil(
      async () =>
        /^([2-9]|\d\d+) events held/.test(
          await page.getByLabel('Debug log size').innerText(),
        ),
      'recording did not start writing events',
    );
    await shot('1-recording');
    await closeSettings(page);
    await page.getByLabel('Debug log marks').waitFor({ timeout: WAIT_MS });
    pass('Turning it on records events and shows the mark bar on the library');

    // Pitch detection on, then a track, with a mark while it plays.
    await turnOnPitchDetection(page);
    await page
      .getByText('Listening', { exact: false })
      .first()
      .waitFor({ timeout: WAIT_MS });
    await page.getByText('Tracks', { exact: true }).first().click();
    await page.getByText('Play all', { exact: true }).click();
    await page
      .getByText(/^Playing · /)
      .first()
      .waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Mark: Sound is thin').click();
    await page
      .getByText('Marked', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('2-marked');
    pass('A mark can be put from the library while a track plays');

    // Long enough for the audio clock to be written (every few seconds).
    await page.waitForTimeout(4500);

    // Download the log and read it.
    await openDebugLog(page);

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText('Download log', { exact: true }).click(),
    ]);
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];

    for await (const chunk of stream) {
      chunks.push(chunk as Buffer);
    }

    const text = Buffer.concat(chunks).toString('utf8');
    // Kept beside the screenshots, to read the file as a person would.
    mkdirSync('browser-session-output', { recursive: true });
    writeFileSync('browser-session-output/debug-log-example.json', text);

    const log = JSON.parse(text) as LogFile;
    const find = (area: string, event: string) =>
      log.entries.findIndex(
        (entry) => entry.area === area && entry.event === event,
      );

    if (log.format !== 'choirlms-debug-log' || !log.environment.userAgent) {
      throw new Error('the file has no format or user agent');
    }

    if (!log.header.audio || !('sessionType' in log.header.audio)) {
      throw new Error('the file has no audio header');
    }

    pass('The downloaded file has the format, the device and an audio header');

    const typeChange = log.entries.findIndex(
      (entry) =>
        entry.area === 'audio-session' &&
        entry.event === 'type' &&
        entry.data?.to === 'play-and-record',
    );
    const micOpened = find('mic', 'stream-opened');
    const loaded = find('playback', 'load');
    const mark = log.entries.findIndex(
      (entry) => entry.area === 'mark' && entry.data?.label === 'Sound is thin',
    );

    // The session type is set before the microphone opens (audio session
    // events exist where the browser has an audio session; Chromium has none,
    // so only the order of the others is required here).
    if (micOpened < 0 || loaded < 0 || mark < 0) {
      throw new Error(
        `missing events: mic ${micOpened}, load ${loaded}, mark ${mark}`,
      );
    }

    if (!(micOpened < loaded && loaded < mark)) {
      throw new Error(
        `out of order: mic ${micOpened}, load ${loaded}, mark ${mark}`,
      );
    }

    void typeChange;
    pass(
      'The microphone, the track load and the mark are in the file, in order',
    );

    const events = new Set(
      log.entries.map((entry) => `${entry.area}:${entry.event}`),
    );

    for (const expected of [
      'engine:active',
      'clock:tick',
      'log:recording-started',
      'page:visibility',
      'sample:state',
      'devices:listed',
    ]) {
      if (!events.has(expected)) {
        throw new Error(`no ${expected} event`);
      }
    }

    pass('The page, device and sample events are in the file');

    if (text.includes('Alto Part') || text.includes(alto.driveFileId)) {
      throw new Error('the log holds a track name or a Drive id');
    }

    pass('The file holds no track name and no Drive id');

    // Copy log puts the same log on the clipboard (the session grants Chromium
    // the clipboard, so the copy is read back here, not checked by hand).
    await page.getByText('Copy log', { exact: true }).click();
    await page
      .getByText('Log copied', { exact: true })
      .waitFor({ timeout: WAIT_MS });

    const copiedText = await page.evaluate(() =>
      navigator.clipboard.readText(),
    );
    const copied = JSON.parse(copiedText) as LogFile;
    const copiedMark = copied.entries.find(
      (entry) => entry.area === 'mark' && entry.data?.label === 'Sound is thin',
    );

    if (copied.format !== 'choirlms-debug-log' || !copiedMark) {
      throw new Error('the copied log has no format or no mark');
    }

    if (copied.entries.length < log.entries.length) {
      throw new Error(
        `the copied log has fewer events (${copied.entries.length}) than the download (${log.entries.length})`,
      );
    }

    if (
      copiedText.includes('Alto Part') ||
      copiedText.includes(alto.driveFileId)
    ) {
      throw new Error('the copied log holds a track name or a Drive id');
    }

    if ((await page.getByLabel('Debug log text').count()) > 0) {
      throw new Error('the select-it fallback showed after a copy that worked');
    }

    await shot('3-copied');
    pass(
      'Copy log puts the same log on the clipboard, with the mark and no names',
    );

    // Turning it off keeps the log for downloading, and the bar goes.
    await page.getByLabel('Record a debug log', { exact: true }).click();
    await closeSettings(page);
    await waitUntil(
      async () => (await page.getByLabel('Debug log marks').count()) === 0,
      'the mark bar stayed after recording was turned off',
    );
    pass('Turning recording off removes the mark bar');
  },
});
