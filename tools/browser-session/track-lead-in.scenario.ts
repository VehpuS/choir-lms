import type { DriveAudioSource, ItemIntro } from '@org/audio-library-models';
import type { Page } from 'playwright';

import {
  buildMockLoop,
  withMockPlaylistItems,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';
import {
  buildMockPlaylist,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { readMediaState } from './media-probe';
import { buildToneMedia } from './mock-media';
import { chooseMenuItem, waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// Track intros (track-lead-in 6.1): a track's count and starting note play
// before it, and it starts at its start point; Resume plays no intro; a
// playlist's next item plays its intro and `Skip intro` starts it at once;
// a loop plays its own intro from the loop's start; at half speed the count
// takes twice as long; `Play intros` off starts from the top with no count;
// and the Intro sheet's tap pad reads a tapped 120 BPM. What the player does
// is read off its media element.
const WAIT_MS = 5000;
// How long an item may take to load and start its count once the queue has
// moved to it, on a busy machine.
const COUNT_APPEAR_MS = 10_000;
const TONE_SECONDS = 30;
const SHORT_SECONDS = 9;
const TRIM_S = 3;
// Two bars of 4/4 at 120 BPM: four seconds at normal speed.
const COUNT_S = 4;
const START_TOLERANCE_S = 0.6;
const TAP_INTERVAL_MS = 500;
const TAP_COUNT = 8;
const SPEED_STEP_PRESSES = 10; // 0.05 each: 1.00x down to 0.50x

const intro = (overrides: Partial<ItemIntro> = {}): ItemIntro => ({
  leadIn: {
    accentDownbeat: true,
    kind: 'count',
    length: 2,
    showVisualCount: true,
    unit: 'bars',
  },
  tempo: { beatUnit: 4, beatsPerBar: 4, bpm: 120, source: 'manual' },
  tone: {
    levelDb: -12,
    midi: 57,
    source: 'piano',
    sustain: { kind: 'first-beat' },
    voice: 'organ',
  },
  ...overrides,
});

// Library views stay mounted while hidden, so a row's control is looked up
// among the visible ones.
const visible = (page: Page, label: string) =>
  page.getByLabel(label).filter({ visible: true }).first();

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

const withIntro = (
  source: DriveAudioSource,
  value: ItemIntro,
): DriveAudioSource => ({ ...source, intro: value });

// Alto is short, so the playlist moves on to Soprano by itself.
const alto = withIntro(
  buildMockSource('Alto Part', { durationMs: SHORT_SECONDS * 1000 }),
  intro({ trimStartMs: TRIM_S * 1000 }),
);
const soprano = withIntro(
  buildMockSource('Soprano Part', { durationMs: TONE_SECONDS * 1000 }),
  intro({ trimStartMs: TRIM_S * 1000 }),
);
const tenor = buildMockSource('Tenor Part', {
  durationMs: TONE_SECONDS * 1000,
});
const verse = buildMockLoop(tenor, 'Tenor verse', {
  endMs: 20_000,
  intro: intro({
    leadIn: {
      accentDownbeat: true,
      kind: 'count',
      length: 1,
      showVisualCount: true,
      unit: 'bars',
    },
  }),
  startMs: 10_000,
});
const sunday = withMockPlaylistItems(buildMockPlaylist('Sunday Set'), [
  { source: alto },
  { source: soprano },
]);

const countCard = (page: Page) =>
  page
    .getByLabel(/^Intro, /)
    .filter({ visible: true })
    .first();

// The mini-player's label: its status line shows the intro's count while
// the intro plays, but its label always says where the queue is.
const queuePosition = (page: Page, item: number) =>
  page
    .getByLabel(new RegExp(`^Now playing: .*· Sunday Set · ${item} of 2`))
    .filter({ visible: true })
    .first();

const position = async (page: Page) =>
  (await readMediaState(page))?.currentTime ?? NaN;

const isPlaying = async (page: Page) => {
  const state = await readMediaState(page);

  return state !== null && !state.paused;
};

// Seconds per beat at 120 BPM, at normal speed.
const BEAT_S = 0.5;
// How long the media element may take to catch up with its start point once
// the count ends on a busy machine; a start from the top stays far behind.
const START_SETTLE_MS = 1500;

/**
 * When the count card was first seen, and how much of the count had already
 * gone by then, read off the beat the card shows. On a busy machine the card
 * can be seen a beat or two late; timing it from that moment alone would
 * make a 4 s count look like 3 s.
 */
const countShownAt = async (page: Page, beatSeconds = BEAT_S) => {
  await countCard(page).waitFor({ timeout: COUNT_APPEAR_MS });
  const at = Date.now();
  const label = (await countCard(page).getAttribute('aria-label')) ?? '';
  const match = /bar (\d+) of \d+, beat (\d+)/i.exec(label);
  const beatsGone = match
    ? (Number(match[1]) - 1) * 4 + (Number(match[2]) - 1)
    : 0;

  return { at, elapsedS: beatsGone * beatSeconds };
};

/** Seconds the count lasted: from its first beat until the card goes. */
const countEndsAfter = async (
  page: Page,
  shown: { at: number; elapsedS: number },
) => {
  await countCard(page).waitFor({ state: 'hidden', timeout: 20_000 });

  return (Date.now() - shown.at) / 1000 + shown.elapsedS;
};

const timeCount = async (page: Page) =>
  countEndsAfter(page, await countShownAt(page));

/**
 * Checks the item plays from `seconds`, not from the top. The element can
 * join a little late on a busy machine and then catches up, so its position
 * is read until it reaches the start point or `START_SETTLE_MS` passes; a
 * start from the top could not get there in that time. Resolves with when
 * playback was first seen.
 */
const expectStartedNear = async (page: Page, seconds: number, what: string) => {
  await waitUntil(() => isPlaying(page), `${what} did not start playing`);
  const playingAt = Date.now();
  let at = await position(page);

  while (
    at < seconds - START_TOLERANCE_S &&
    Date.now() - playingAt < START_SETTLE_MS
  ) {
    await page.waitForTimeout(100);
    at = await position(page);
  }

  const settledS = (Date.now() - playingAt) / 1000;

  if (at < seconds - START_TOLERANCE_S || at > seconds + 2 + settledS) {
    throw new Error(`${what} started at ${at.toFixed(2)} s, not ${seconds} s`);
  }

  return playingAt;
};

void runScenario({
  drive: {
    media: {
      [alto.driveFileId]: buildToneMedia({ seconds: SHORT_SECONDS }),
      [soprano.driveFileId]: buildToneMedia({ seconds: TONE_SECONDS }),
      [tenor.driveFileId]: buildToneMedia({ seconds: TONE_SECONDS }),
    },
    state: 'authorized',
  },
  library: {
    loops: [verse],
    playlists: [sunday],
    sources: [alto, soprano, tenor],
  },
  mediaProbe: true,
  steps: async ({ page, pass, shot }) => {
    await waitForTrack(page, 'Soprano Part');

    // A track with an intro: the count, then the music from the start point.
    await page.getByLabel('Play Soprano Part').first().click();
    const firstShownAt = await countShownAt(page);

    await shot('1-count');

    if ((await isPlaying(page)) && (await position(page)) < TRIM_S - 0.5) {
      throw new Error('the track played from the top during its count');
    }

    const shown = await countEndsAfter(page, firstShownAt);

    if (shown < COUNT_S - 1 || shown > COUNT_S + 1.5) {
      throw new Error(
        `the count showed for ${shown.toFixed(1)} s, not ${COUNT_S} s`,
      );
    }

    await expectStartedNear(page, TRIM_S, 'Soprano Part');
    pass('A track counts in for two bars, then plays from its start point');

    // Resume plays no intro.
    await page.getByLabel('Pause Soprano Part').first().click();
    await waitUntil(
      async () => !(await isPlaying(page)),
      'Pause did not pause the player',
    );
    await page.getByLabel('Resume Soprano Part').first().click();
    await waitUntil(() => isPlaying(page), 'Resume did not play');
    await page.waitForTimeout(500);

    if ((await countCard(page).count()) > 0) {
      throw new Error('Resume played the intro again');
    }

    pass('Resume continues with no intro');

    // A playlist: the next item plays its intro, and Skip intro starts it now.
    // The queue position is read whatever the status says: the player only
    // shows `Playing` once the track itself starts, near the end of the count
    // (1.5 s before the music in Chromium), so waiting for `Playing` left the
    // steps below racing the count's last beats.
    await page.getByText('Playlists', { exact: true }).first().click();
    await page.getByLabel('Play Sunday Set').click();
    await queuePosition(page, 1).waitFor({ timeout: 10_000 });
    await timeCount(page);
    await expectStartedNear(page, TRIM_S, 'Alto Part');
    await queuePosition(page, 2).waitFor({ timeout: 20_000 });
    await countCard(page).waitFor({ timeout: COUNT_APPEAR_MS });
    await shot('2-playlist-advance');
    pass('Moving on in a playlist plays the next item’s intro');

    const skippedAt = Date.now();

    await visible(page, 'Skip intro').click();
    await countCard(page).waitFor({ state: 'hidden', timeout: WAIT_MS });
    const playingAt = await expectStartedNear(
      page,
      TRIM_S,
      'Soprano Part after Skip intro',
    );

    if (playingAt - skippedAt > 2500) {
      throw new Error('Skip intro did not start the music at once');
    }

    pass('Skip intro starts the item from its start point at once');

    // A loop with its own intro starts from the loop's start.
    await page.getByText('Loops', { exact: true }).first().click();
    await page.getByLabel('Play Tenor verse').click();
    const loopCount = await timeCount(page);

    if (loopCount > COUNT_S - 0.5) {
      throw new Error(`the loop's one-bar count showed for ${loopCount} s`);
    }

    await expectStartedNear(page, 10, 'Tenor verse');
    pass('A loop counts in with its own intro and starts at the loop’s start');

    // The Intro sheet's tap pad reads a tapped tempo.
    await page.getByText('Tracks', { exact: true }).first().click();
    await visible(page, 'Soprano Part options').click();
    await chooseMenuItem(page, 'Edit lead-in');
    await page.getByText('Tap the tempo', { exact: true }).click();
    const pad = page
      .getByLabel('Tap', { exact: true })
      .filter({ visible: true });
    await pad.first().waitFor({ timeout: WAIT_MS });
    await pad.first().scrollIntoViewIfNeeded();
    const box = await pad.first().boundingBox();

    if (box === null) {
      throw new Error('the tap pad is not on screen');
    }

    const centerX = box.x + box.width / 2;
    const centerY = box.y + box.height / 2;
    const tapsFrom = Date.now();

    // Raw presses on a fixed grid: a locator click waits for the page to
    // settle first, which can push a tap late enough to start a new run.
    for (let tap = 0; tap < TAP_COUNT; tap += 1) {
      await page.waitForTimeout(
        Math.max(0, tapsFrom + tap * TAP_INTERVAL_MS - Date.now()),
      );
      await page.mouse.move(centerX, centerY);
      await page.mouse.down();
      await page.mouse.up();
    }

    const useTapped = page.getByText(/^Use 1(1[5-9]|2[0-5])(\.\d)?$/).first();

    await useTapped.waitFor({ timeout: WAIT_MS }).catch(async () => {
      throw new Error(
        `the tap pad did not offer about 120 BPM: it reads "${await pad.first().innerText()}"`,
      );
    });
    await shot('3-tap-tempo');
    pass('Tapping at 120 BPM offers Use 120');

    // The sheet says what an intro is, hides the tempo where nothing uses it,
    // and takes a silence to a tenth of a second (7.4 to 7.6).
    await page
      .getByText(/^An intro plays before this item/)
      .filter({ visible: true })
      .first()
      .waitFor({ timeout: WAIT_MS });
    await page
      .getByLabel('Silence', { exact: true })
      .filter({ visible: true })
      .first()
      .click();
    // The starting note lasts its first beat, which still needs the tempo.
    await page
      .getByLabel('Until the music', { exact: true })
      .filter({ visible: true })
      .first()
      .click();
    const silence = page
      .getByLabel('Silence in seconds')
      .filter({ visible: true })
      .first();

    await silence.waitFor({ timeout: WAIT_MS });

    if (
      (await page
        .getByText('Tap the tempo', { exact: true })
        .filter({ visible: true })
        .count()) > 0
    ) {
      throw new Error(
        'the Tempo section shows for a silence and a note until the music',
      );
    }

    await silence.fill('1.3');
    await silence.press('Enter');

    if ((await silence.inputValue()) !== '1.3 s') {
      throw new Error(
        `a typed 1.3 s silence reads "${await silence.inputValue()}"`,
      );
    }

    pass('A silence with a note until the music hides the tempo; 1.3 s typed');
    await page.getByText('Cancel', { exact: true }).first().click();
    await page.getByText('Discard', { exact: true }).first().click();

    // At half speed the count takes twice as long. A new start from the
    // library goes back to 1.00×, so the speed is set during a playlist and
    // kept through Next.
    await page.getByText('Playlists', { exact: true }).first().click();
    await visible(page, 'Play Sunday Set').click();
    await page
      .getByText(/Playing · Sunday Set · 1 of 2/)
      .first()
      .waitFor({ timeout: 10_000 });
    await page.getByLabel(/^Now playing:/).click();
    await page.getByLabel('Speed 1.00×. Open speed and pitch').click();
    await page.getByLabel('Speed', { exact: true }).focus();
    for (let press = 0; press < SPEED_STEP_PRESSES; press += 1) {
      await page.keyboard.press('ArrowLeft');
    }

    await page.getByLabel('Speed 0.50×').waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Close speed and pitch').click();
    await page.getByLabel('Next queue item').click();
    const halfShownAt = await countShownAt(page, BEAT_S * 2);
    const halfSpeed = await countEndsAfter(page, halfShownAt);

    if (halfSpeed < COUNT_S * 2 - 1.5) {
      throw new Error(
        `at 0.50× the count showed for ${halfSpeed.toFixed(1)} s, not about ${COUNT_S * 2} s`,
      );
    }

    await expectStartedNear(page, TRIM_S, 'Soprano Part at half speed');
    pass('At 0.50× the count is twice as long and lands on the start point');
    await closePlaybackView(page);

    // Play intros off: no count, and the track starts from the top.
    await page.evaluate(() => {
      localStorage.setItem('choirlms.intros.playIntros', 'false');
    });
    await page.reload();
    await waitForTrack(page, 'Soprano Part');
    await visible(page, 'Play Soprano Part').click();
    await waitUntil(() => isPlaying(page), 'the track did not play');

    if ((await countCard(page).count()) > 0) {
      throw new Error('an intro played with Play intros off');
    }

    if ((await position(page)) > TRIM_S - 1) {
      throw new Error(
        'with Play intros off the track did not start from the top',
      );
    }

    pass('With Play intros off a track plays from the top with no count');
  },
});
