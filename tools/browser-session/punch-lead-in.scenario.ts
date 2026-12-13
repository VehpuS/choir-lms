import type { Page } from 'playwright';

import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { readMediaState } from './media-probe';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// A punch near the track's start (track-lead-in 6.1): with `In` at 1 s and a
// 3 s pre-roll, the sheet says a count fills the missing time; with `Count
// in` on it names the track's intro as the tempo's source. Armed and played,
// the strip reads `Counting in…` while the track waits at its start, then
// the track plays and the take starts at `In`.
const WAIT_MS = 5000;
const TONE_SECONDS = 20;

const alto = {
  ...buildMockSource('Alto Part', { durationMs: TONE_SECONDS * 1000 }),
  intro: {
    tempo: {
      beatUnit: 4,
      beatsPerBar: 4,
      bpm: 120,
      source: 'manual' as const,
    },
  },
};

const isPlaying = async (page: Page) => {
  const state = await readMediaState(page);

  return state !== null && !state.paused;
};

const typeTime = async (page: Page, label: string, text: string) => {
  const field = page.getByLabel(label, { exact: true });

  await field.fill(text);
  await field.press('Enter');
};

void runScenario({
  drive: {
    media: { [alto.driveFileId]: buildToneMedia({ seconds: TONE_SECONDS }) },
    state: 'authorized',
  },
  library: { playlists: [], sources: [alto] },
  mediaProbe: true,
  microphone: true,
  steps: async ({ page, pass, shot }) => {
    await waitForTrack(page, 'Alto Part');
    await page.getByLabel('Play Alto Part').first().click();
    await waitUntil(() => isPlaying(page), 'the track did not start playing');
    // Pause from the row: the playback view covers it once open.
    await page.getByLabel('Pause Alto Part').first().click();
    await waitUntil(
      async () => !(await isPlaying(page)),
      'the track did not pause',
    );
    await page.getByLabel(/^Now playing:/).click();
    await page.getByLabel('Playback practice tools').click();
    await page.getByLabel('Recording, off').click();
    await page.getByText('Ready.').first().waitFor({ timeout: WAIT_MS });

    // Close the practice tools menu if it is still open over the strip.
    if ((await page.getByLabel('Recording, on').count()) > 0) {
      await page.keyboard.press('Escape');
      await page
        .getByLabel('Recording, on')
        .waitFor({ state: 'detached', timeout: WAIT_MS });
    }

    // The punch sheet: In close to the start.
    await page.getByLabel('Between…', { exact: true }).click();
    await page.getByLabel('In time').waitFor({ timeout: WAIT_MS });
    await typeTime(page, 'In time', '0:01');
    await typeTime(page, 'Out time', '0:06');
    await page
      .getByText(
        '“In” is close to the start, so a count plays before the track.',
      )
      .waitFor({ timeout: WAIT_MS });
    await shot('1-punch-sheet-near-start');
    pass('The sheet says a count fills the time before a range near the start');

    await page.getByLabel('Count in', { exact: true }).click();
    await page
      .getByText('At 120 BPM, from the track’s intro.')
      .first()
      .waitFor({ timeout: WAIT_MS });
    pass('Count in names the track’s intro as the source of its tempo');

    await page.getByText('Arm', { exact: true }).click();
    // The first recording asks to keep audio on the device.
    await page
      .getByText('Recording keeps audio on this device', { exact: false })
      .waitFor({ timeout: WAIT_MS });
    await page.getByText('Continue', { exact: true }).click();
    await page
      .getByText(/^Armed · /)
      .first()
      .waitFor({ timeout: WAIT_MS });

    // Play: the count, with the track waiting at its start, then the take.
    const playedAt = Date.now();

    await page.getByLabel('Play', { exact: true }).click();
    await page.getByText('Counting in…').first().waitFor({ timeout: WAIT_MS });
    await shot('2-counting-in');

    if (
      (await isPlaying(page)) &&
      ((await readMediaState(page))?.currentTime ?? 0) > 0.5
    ) {
      throw new Error('the track played on before the count');
    }

    pass('The strip reads Counting in while the count plays before the track');

    await page.getByLabel('Stop recording').waitFor({ timeout: 15_000 });
    const tookMs = Date.now() - playedAt;
    const at = (await readMediaState(page))?.currentTime ?? NaN;

    if (tookMs < 2000 || at < 0.8 || at > 2.5) {
      throw new Error(
        `the take started ${tookMs} ms after Play, with the track at ${at.toFixed(2)} s`,
      );
    }

    await shot('3-recording');
    pass(
      'After the count the track plays from its start and the take starts at In',
    );

    await page
      .getByText('Recording saved')
      .first()
      .waitFor({ timeout: 15_000 });
    await page.getByText('Done', { exact: true }).click();
    pass('The take stops at Out and is saved');
  },
});
