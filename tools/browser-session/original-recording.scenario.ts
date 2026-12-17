import assert from 'node:assert/strict';

import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { readMediaState } from './media-probe';
import { buildToneMedia } from './mock-media';
import {
  chooseMenuItem,
  openTrackMenu,
  waitForTrack,
  waitUntil,
} from './page-helpers';
import { runScenario } from './scenario-runner';

// external-music-sources 1.6: a track's `Original recording` links. The sheet
// lists a saved YouTube link, a pasted Spotify link is added and saved,
// `Listen` pauses the practice track and shows the service's official player
// (a local stub page stands in for it, under the page's frame-src), and
// `Open in Spotify` opens the service's page in a new window.
const OWNER = 'local-device-user';
const SOURCES_KEY = `choirlms:practice:sources:${OWNER}`;
const TRACK = 'Soprano Part';
const TONE_SECONDS = 60;
const WAIT_MS = 5000;
const YOUTUBE_EMBED = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';
const SPOTIFY_TRACK = 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';
const SPOTIFY_EMBED =
  'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC';
const stubPlayer = (name: string) => ({
  body: Buffer.from(
    `<!doctype html><html><body><p>${name} player</p></body></html>`,
  ),
  contentType: 'text/html',
});

const track = buildMockSource(TRACK, {
  durationMs: TONE_SECONDS * 1000,
  originalLinks: [
    {
      addedAt: '2026-12-18T00:00:00.000Z',
      embed: { kind: 'youtube', videoId: 'dQw4w9WgXcQ' },
      id: 'original:video',
      label: 'Official video',
      service: 'youtube',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    },
  ],
});

// A string, not a function: the test runner's transform injects a `__name`
// helper into named functions, which the page does not have.
const RECORD_OPEN = `
  window.__opened = [];
  window.open = (url) => {
    window.__opened.push(String(url));
    return null;
  };
`;

type StoredSource = {
  name: string;
  originalLinks?: { service: string; url: string }[];
};

void runScenario({
  drive: {
    media: { [track.driveFileId]: buildToneMedia({ seconds: TONE_SECONDS }) },
    state: 'authorized',
  },
  library: { playlists: [], sources: [track] },
  mediaProbe: true,
  webFiles: {
    [SPOTIFY_EMBED]: stubPlayer('Spotify'),
    [YOUTUBE_EMBED]: stubPlayer('YouTube'),
  },
  steps: async ({ page, pass, session, shot }) => {
    const savedLinks = async () =>
      (await session.readStored<StoredSource[]>(SOURCES_KEY))?.find(
        ({ name }) => name === TRACK,
      )?.originalLinks ?? [];

    await waitForTrack(page, TRACK);
    await page.evaluate(RECORD_OPEN);

    await openTrackMenu(page, TRACK);
    await chooseMenuItem(page, 'Original recording');
    await page.getByText('Official video').waitFor({ timeout: WAIT_MS });
    await page.getByText('YouTube · Plays here').waitFor();
    pass('The Original recording sheet lists the saved YouTube link');

    await page.getByRole('button', { exact: true, name: 'Add link' }).click();
    await page
      .getByLabel('Link to the original recording')
      .fill(`${SPOTIFY_TRACK}?si=share-tracking`);
    await page.getByRole('button', { exact: true, name: 'Add link' }).click();
    await page.getByText('Spotify · Plays here').waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => (await savedLinks()).length === 2,
      'the Spotify link was not saved',
    );
    assert.deepEqual(
      (await savedLinks()).map(({ service, url }) => ({ service, url })),
      [
        {
          service: 'youtube',
          url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        },
        { service: 'spotify', url: SPOTIFY_TRACK },
      ],
    );
    pass('A pasted Spotify link is added without its share tracking');
    await shot('original-recording-sheet');
    await page.getByRole('button', { exact: true, name: 'Done' }).click();

    await page.getByLabel(`Play ${TRACK}`).first().click();
    await waitUntil(async () => {
      const state = await readMediaState(page);

      return state !== null && !state.paused;
    }, 'the track did not start playing');

    await openTrackMenu(page, TRACK);
    await chooseMenuItem(page, 'Original recording');
    await page
      .getByRole('button', { exact: true, name: 'Listen' })
      .first()
      .click();

    const youtubeFrame = page.locator(`iframe[src="${YOUTUBE_EMBED}"]`);

    await youtubeFrame.waitFor({ timeout: WAIT_MS });
    await page
      .frameLocator(`iframe[src="${YOUTUBE_EMBED}"]`)
      .getByText('YouTube player')
      .waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => (await readMediaState(page))?.paused === true,
      'the practice track kept playing under the original',
    );
    pass('Listen pauses the practice track and loads the YouTube player');
    await shot('original-recording-listen');

    // The player's sheet sits over the links sheet; its Done comes last.
    await page
      .getByRole('button', { exact: true, name: 'Done' })
      .last()
      .click();
    await page
      .getByRole('button', { exact: true, name: 'Listen' })
      .last()
      .click();
    await page
      .frameLocator(`iframe[src="${SPOTIFY_EMBED}"]`)
      .getByText('Spotify player')
      .waitFor({ timeout: WAIT_MS });
    await page
      .getByRole('button', { exact: true, name: 'Open in Spotify' })
      .click();

    const opened = await page.evaluate<string[]>('window.__opened');

    assert.deepEqual(opened, [SPOTIFY_TRACK]);
    pass('Open in Spotify opens the Spotify page');
  },
});
