import type { ItemIntro } from '@org/audio-library-models';
import type { Page } from 'playwright';

import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import {
  readAudioOutput,
  resetAudioOutput,
  type AudioOutput,
} from './audio-output-tap';
import { readMediaState } from './media-probe';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// Where the count's clicks and the music land in the audio the page produces
// (track-lead-in 6.1, as the audio quality checks measure): two bars of 4/4 at
// 120 BPM click every 500 ms, and the track comes in 4 s after the first
// click; at 0.50× every 1000 ms and 8 s. Read from the output tap, so the
// clicks and the track are on one clock. Chromium only, where the track goes
// through Web Audio during a lead-in. Matrix lane: sensitive to machine speed.
const WAIT_MS = 5000;
const TONE_SECONDS = 30;
const TRIM_S = 2;
const CLICKS = 8;
const SPACING_TOLERANCE_MS = 3;
const ENTRY_TOLERANCE_MS = 25;
const SPEED_STEP_PRESSES = 10; // 0.05 each: 1.00x down to 0.50x
// An onset: the level rises past ON after at least MIN_QUIET_MS below OFF.
const ON_LEVEL = 0.05;
const OFF_LEVEL = 0.01;
const MIN_QUIET_MS = 120;
const FIRST_QUIET_MS = 20;

// Escape closes the playback view; a first press can land on a panel that
// is still closing, so press until the view is gone.
const closePlaybackView = async (page: Page) => {
  const tools = page.getByLabel('Playback practice tools');

  for (let press = 0; press < 3 && (await tools.count()) > 0; press += 1) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }

  await tools.waitFor({ state: 'detached', timeout: WAIT_MS });
};

const intro: ItemIntro = {
  leadIn: {
    accentDownbeat: true,
    kind: 'count',
    length: 2,
    showVisualCount: true,
    unit: 'bars',
  },
  tempo: { beatUnit: 4, beatsPerBar: 4, bpm: 120, source: 'manual' },
  trimStartMs: TRIM_S * 1000,
};
const soprano = {
  ...buildMockSource('Soprano Part', { durationMs: TONE_SECONDS * 1000 }),
  intro,
};
const tenor = buildMockSource('Tenor Part', {
  durationMs: TONE_SECONDS * 1000,
});

/** The times, in ms from the capture's start, where sound begins after quiet. */
const findOnsetsMs = ({ samples, sampleRate }: AudioOutput) => {
  const window = Math.max(1, Math.round(sampleRate / 1000));
  const onsets: number[] = [];
  // Sound already playing when the capture starts is not an onset.
  let quietMs = 0;

  for (let start = 0; start + window <= samples.length; start += window) {
    let peak = 0;
    let firstLoud = -1;

    for (let index = start; index < start + window; index += 1) {
      const level = Math.abs(samples[index] ?? 0);

      peak = Math.max(peak, level);

      if (firstLoud < 0 && level >= ON_LEVEL) {
        firstLoud = index;
      }
    }

    // The first onset needs only a moment of quiet before it: the capture
    // can begin just before the first click.
    const neededQuietMs = onsets.length === 0 ? FIRST_QUIET_MS : MIN_QUIET_MS;

    if (firstLoud >= 0 && quietMs >= neededQuietMs) {
      onsets.push((firstLoud / sampleRate) * 1000);
    }

    quietMs = peak < OFF_LEVEL ? quietMs + 1 : 0;
  }

  return onsets;
};

const isPlaying = async (page: Page) => {
  const state = await readMediaState(page);

  return state !== null && !state.paused;
};

/** Plays Soprano from the library and returns what reached the speakers. */
const captureStart = async (page: Page, seconds: number) => {
  await resetAudioOutput(page);
  await page.getByLabel('Play Soprano Part').first().click();
  await page.waitForTimeout(seconds * 1000);

  return readAudioOutput(page);
};

const expectTiming = (output: AudioOutput, spacingMs: number, what: string) => {
  const onsets = findOnsetsMs(output);

  if (onsets.length < CLICKS + 1) {
    throw new Error(
      `${what}: heard ${onsets.length} onsets, not ${CLICKS} clicks and the music (${onsets.map((ms) => ms.toFixed(0)).join(', ')})`,
    );
  }

  const [first = 0] = onsets;

  for (let click = 1; click < CLICKS; click += 1) {
    const gap = (onsets[click] ?? 0) - (onsets[click - 1] ?? 0);

    if (Math.abs(gap - spacingMs) > SPACING_TOLERANCE_MS) {
      throw new Error(
        `${what}: clicks ${click} and ${click + 1} are ${gap.toFixed(1)} ms apart, not ${spacingMs} (onsets at ${onsets.map((ms) => ms.toFixed(0)).join(', ')} ms)`,
      );
    }
  }

  const entry = (onsets[CLICKS] ?? 0) - first;
  const expected = spacingMs * CLICKS;

  if (Math.abs(entry - expected) > ENTRY_TOLERANCE_MS) {
    throw new Error(
      `${what}: the music came in ${entry.toFixed(1)} ms after the first click, not ${expected}`,
    );
  }

  return entry - expected;
};

void runScenario({
  audioTap: true,
  drive: {
    media: {
      [soprano.driveFileId]: buildToneMedia({ seconds: TONE_SECONDS }),
      [tenor.driveFileId]: buildToneMedia({ seconds: TONE_SECONDS }),
    },
    state: 'authorized',
  },
  library: { playlists: [], sources: [soprano, tenor] },
  mediaProbe: true,
  steps: async ({ page, pass }) => {
    await waitForTrack(page, 'Soprano Part');

    // Start the audio graph (and the tap on it) with a track that has no intro.
    await page.getByLabel('Play Tenor Part').first().click();
    await waitUntil(() => isPlaying(page), 'Tenor Part did not play');
    await page.waitForTimeout(1000);
    await page.getByLabel('Pause Tenor Part').first().click();
    await waitUntil(
      async () => !(await isPlaying(page)),
      'Pause did not pause',
    );
    await page.waitForTimeout(500);

    const atNormal = await captureStart(page, 6);
    const lateMs = expectTiming(atNormal, 500, 'At 1.00×');

    pass(
      `At 1.00× the clicks are 500 ms apart and the music comes in on the beat (${lateMs.toFixed(1)} ms)`,
    );

    // Half speed, set from the playback sheet.
    await page.getByLabel('Pause Soprano Part').first().click();
    await page.getByLabel(/^Now playing:/).click();
    await page.getByLabel('Speed 1.00×. Open speed and pitch').click();
    await page.getByLabel('Speed', { exact: true }).focus();
    for (let press = 0; press < SPEED_STEP_PRESSES; press += 1) {
      await page.keyboard.press('ArrowLeft');
    }

    await page.getByLabel('Speed 0.50×').waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Close speed and pitch').click();
    await closePlaybackView(page);
    // Another item first, so Soprano starts again from its intro.
    await page.getByLabel('Play Tenor Part').first().click();
    await waitUntil(() => isPlaying(page), 'Tenor Part did not play');
    await page.getByLabel('Pause Tenor Part').first().click();
    await waitUntil(
      async () => !(await isPlaying(page)),
      'Tenor Part did not pause',
    );
    await page.waitForTimeout(500);

    const atHalf = await captureStart(page, 10);
    const halfLateMs = expectTiming(atHalf, 1000, 'At 0.50×');

    pass(
      `At 0.50× the clicks are 1000 ms apart and the music comes in on the beat (${halfLateMs.toFixed(1)} ms)`,
    );
  },
});
