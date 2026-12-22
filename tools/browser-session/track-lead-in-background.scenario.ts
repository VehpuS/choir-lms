import type { DriveAudioSource, ItemIntro } from '@org/audio-library-models';
import type { Page } from 'playwright';

import { withMockPlaylistItems } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';
import {
  buildMockPlaylist,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { readMediaState } from './media-probe';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// Track intros in the background (track-lead-in 7.3): with the page hidden, a
// playlist that moves on into an item with an intro plays the intro as a
// short WAV file on the track's own media element, then the item from its
// start point. The file's end is not taken for the item's end, so the queue
// stays on that item. What the element plays is read off it.
const WAIT_MS = 5000;
const SHORT_SECONDS = 8;
const TONE_SECONDS = 30;
const TRIM_S = 3;
// One bar of 4/4 at 120 BPM.
const COUNT_S = 2;

// Plain script text: it runs in the page. Hides the page the way a browser
// reports it, and notes every source the media elements are given.
const PAGE_STUB = `
  (() => {
    window.__hidden = false;
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (window.__hidden ? 'hidden' : 'visible') });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__hidden });
    window.__setHidden = (hidden) => {
      window.__hidden = hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    };
    window.__sources = [];
    const descriptor = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
    Object.defineProperty(HTMLMediaElement.prototype, 'src', {
      configurable: true,
      get() { return descriptor.get.call(this); },
      set(value) { window.__sources.push(String(value)); descriptor.set.call(this, value); },
    });
  })();
`;

const intro: ItemIntro = {
  leadIn: {
    accentDownbeat: true,
    kind: 'count',
    length: 1,
    showVisualCount: true,
    unit: 'bars',
  },
  tempo: { beatUnit: 4, beatsPerBar: 4, bpm: 120, source: 'manual' },
  trimStartMs: TRIM_S * 1000,
};

const withIntro = (source: DriveAudioSource): DriveAudioSource => ({
  ...source,
  intro,
});

// Bass is short and has no intro, so the playlist moves on to Tenor by itself.
const bass = buildMockSource('Bass Part', { durationMs: SHORT_SECONDS * 1000 });
const tenor = withIntro(
  buildMockSource('Tenor Part', { durationMs: TONE_SECONDS * 1000 }),
);
const evening = withMockPlaylistItems(buildMockPlaylist('Evening Set'), [
  { source: bass },
  { source: tenor },
]);

// The mini-player's label: its status line shows the intro's count while
// the intro plays, but its label always says where the queue is.
const queuePosition = (page: Page, item: number) =>
  page
    .getByLabel(new RegExp(`^Now playing: .*· Evening Set · ${item} of 2`))
    .filter({ visible: true })
    .first();

/** The content types of the blob sources the element was given, in order. */
const sourceTypes = (page: Page) =>
  page.evaluate(async () => {
    const sources = (window as unknown as { __sources: string[] }).__sources;
    const types: string[] = [];

    for (const source of sources) {
      if (!source.startsWith('blob:')) {
        continue;
      }

      try {
        types.push((await (await fetch(source)).blob()).type || 'unknown');
      } catch {
        types.push('revoked');
      }
    }

    return types;
  });

void runScenario({
  drive: {
    media: {
      [bass.driveFileId]: buildToneMedia({ seconds: SHORT_SECONDS }),
      [tenor.driveFileId]: buildToneMedia({ seconds: TONE_SECONDS }),
    },
    state: 'authorized',
  },
  library: { playlists: [evening], sources: [bass, tenor] },
  mediaProbe: true,
  requires: ['chromium'],
  steps: async ({ page, pass }) => {
    await page.addInitScript(PAGE_STUB);
    await page.reload();
    await waitForTrack(page, 'Bass Part');
    await page.getByText('Playlists', { exact: true }).first().click();
    await page.getByLabel('Play Evening Set').click();
    await queuePosition(page, 1).waitFor({ timeout: 10_000 });
    await waitUntil(async () => {
      const state = await readMediaState(page);
      return state !== null && !state.paused && state.currentTime > 1;
    }, 'Bass Part did not start');

    // Tenor's intro file is rendered while Bass plays; then the page hides.
    await page.waitForTimeout(2000);
    await page.evaluate(() => {
      (window as unknown as { __sources: string[] }).__sources = [];
      (window as unknown as { __setHidden: (h: boolean) => void }).__setHidden(
        true,
      );
    });

    await queuePosition(page, 2).waitFor({ timeout: 20_000 });
    const movedAt = Date.now();

    await waitUntil(
      async () => (await sourceTypes(page)).includes('audio/wav'),
      'the hidden advance did not play the intro as a file',
      WAIT_MS,
    );
    await waitUntil(
      async () => {
        const state = await readMediaState(page);
        return (
          state !== null &&
          !state.paused &&
          state.currentTime >= TRIM_S - 0.6 &&
          state.currentTime < TRIM_S + 3
        );
      },
      'Tenor Part did not play from its start point after its intro',
      WAIT_MS + COUNT_S * 1000,
    );

    const joinedAfterS = (Date.now() - movedAt) / 1000;

    if (joinedAfterS < COUNT_S - 0.8) {
      throw new Error(
        `Tenor Part started ${joinedAfterS.toFixed(1)} s after the advance, before its ${COUNT_S} s intro could play`,
      );
    }

    pass(
      'A hidden playlist advance plays the intro file, then the item from its start point',
    );

    // The file's end was not the item's: the queue stays on Tenor, playing.
    await page.waitForTimeout(1500);

    if (!(await queuePosition(page, 2).isVisible())) {
      throw new Error('the queue moved on when the intro file ended');
    }

    const state = await readMediaState(page);

    if (state === null || state.paused || state.currentTime < TRIM_S) {
      throw new Error('Tenor Part stopped after its intro file');
    }

    pass('The intro file ending does not end the item or move the queue');
  },
});
