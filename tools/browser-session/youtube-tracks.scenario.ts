import assert from 'node:assert/strict';

import {
  buildMockFolder,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import {
  chooseMenuItem,
  openTab,
  openTrackMenu,
  visibleText,
  waitUntil,
} from './page-helpers';
import { runScenario } from './scenario-runner';

// YouTube tracks (external-music-sources section 3): from a Files folder,
// `Add from YouTube` takes a video link, names the track from YouTube's
// oEmbed title and files it in the folder. Its menu offers `Open in YouTube`
// and none of the Drive or offline actions. Playing it opens the playback
// screen, where YouTube's player (a local stand-in for the IFrame API, served
// at the real script address so the page's CSP is exercised) is shown at
// 200 px or more and is driven by the app's play and pause, and a plain
// track slider stands in for the waveform, with no note.
const OWNER = 'local-device-user';
const SOURCES_KEY = `choirlms:practice:sources:${OWNER}`;
const TREE_KEY = `choirlms:practice:library-tree:${OWNER}`;
const VIDEO_ID = 'dQw4w9WgXcQ';
const WATCH_URL = `https://www.youtube.com/watch?v=${VIDEO_ID}`;
const TITLE = 'Stub warm-up';
const WAIT_MS = 5000;
const SPEED_STEP_PRESSES = 10; // 0.05 each: 1.00x down to 0.50x

// The stand-in for YouTube's IFrame API: a player that keeps its own clock,
// records the calls it gets and reports state changes as YouTube does.
const IFRAME_API_STUB = `
(function () {
  var stub = (window.__ytStub = { calls: [], players: [] });
  function Player(element, options) {
    var self = this;
    stub.players.push(this);
    this.options = options;
    this.state = -1;
    this.base = 0;
    this.startedAt = 0;
    this.rate = 1;
    this.volume = 100;
    var label = document.createElement('p');
    label.textContent = 'YouTube stand-in ' + options.videoId;
    label.style.color = '#fff';
    element.appendChild(label);
    setTimeout(function () {
      if (options.events && options.events.onReady) {
        options.events.onReady({ target: self });
      }
    }, 50);
  }
  Player.prototype.emit = function (state) {
    this.state = state;
    var events = this.options.events;
    if (events && events.onStateChange) {
      events.onStateChange({ data: state, target: this });
    }
  };
  Player.prototype.getCurrentTime = function () {
    return this.state === 1
      ? this.base + ((performance.now() - this.startedAt) / 1000) * this.rate
      : this.base;
  };
  Player.prototype.playVideo = function () {
    stub.calls.push('playVideo');
    if (this.state === 1) return;
    this.startedAt = performance.now();
    this.emit(1);
  };
  Player.prototype.pauseVideo = function () {
    stub.calls.push('pauseVideo');
    this.base = this.getCurrentTime();
    this.emit(2);
  };
  Player.prototype.seekTo = function (seconds) {
    stub.calls.push('seekTo ' + Math.round(seconds));
    this.base = seconds;
    this.startedAt = performance.now();
  };
  Player.prototype.getDuration = function () { return 60; };
  Player.prototype.getPlayerState = function () { return this.state; };
  Player.prototype.setVolume = function (volume) { this.volume = volume; };
  Player.prototype.setPlaybackRate = function (rate) {
    stub.calls.push('setPlaybackRate ' + rate);
    this.base = this.getCurrentTime();
    this.startedAt = performance.now();
    this.rate = rate;
  };
  Player.prototype.getPlaybackRate = function () { return this.rate; };
  Player.prototype.getAvailablePlaybackRates = function () {
    return [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  };
  Player.prototype.cueVideoById = function (videoId) {
    stub.calls.push('cueVideoById ' + videoId);
    this.base = 0;
    this.emit(5);
  };
  Player.prototype.destroy = function () { stub.calls.push('destroy'); };
  window.YT = { Player: Player, loaded: 1 };
  if (typeof window.onYouTubeIframeAPIReady === 'function') {
    window.onYouTubeIframeAPIReady();
  }
})();
`;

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
  id: string;
  mimeType: string;
  name: string;
  youtubeVideoId?: string;
};
type Tree = {
  fileLinks: { entityId: string; parentFolderId: string }[];
};

const spring = buildMockFolder('Spring');
const alto = buildMockSource('Alto Part');

void runScenario({
  drive: { state: 'authorized' },
  library: { folders: [spring], playlists: [], sources: [alto] },
  webFiles: {
    'https://www.youtube.com/iframe_api': {
      body: Buffer.from(IFRAME_API_STUB),
      contentType: 'text/javascript',
    },
    'https://www.youtube.com/oembed?**': {
      body: Buffer.from(JSON.stringify({ title: TITLE })),
      contentType: 'application/json',
    },
  },
  steps: async ({ page, pass, session, shot }) => {
    const stubCalls = () => page.evaluate<string[]>('window.__ytStub.calls');

    await openTab(page, 'Library');
    await visibleText(page, 'Spring').click();
    await page
      .getByLabel('Create in Spring')
      .filter({ visible: true })
      .first()
      .click();
    await page
      .getByText('Add from YouTube', { exact: true })
      .filter({ visible: true })
      .last()
      .click();
    await page
      .getByText(/^YouTube tracks play in YouTube’s own player/)
      .waitFor({ timeout: WAIT_MS });
    pass('Files offers Add from YouTube, with its one-time notice');

    await page
      .getByLabel('YouTube link', { exact: true })
      .fill(`youtu.be/${VIDEO_ID}?si=share-tracking`);
    await page.getByRole('button', { exact: true, name: 'Add track' }).click();
    await page
      .getByText('Added to Spring', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('youtube-added');

    let added: StoredSource | undefined;

    await waitUntil(async () => {
      added = (
        (await session.readStored<StoredSource[]>(SOURCES_KEY)) ?? []
      ).find(({ youtubeVideoId }) => youtubeVideoId === VIDEO_ID);

      return Boolean(added);
    }, 'the YouTube track was not saved');
    assert.equal(added?.name, TITLE);
    assert.equal(added?.mimeType, 'video/x-youtube');
    await waitUntil(async () => {
      const tree = await session.readStored<Tree>(TREE_KEY);

      return (tree?.fileLinks ?? []).some(
        ({ entityId, parentFolderId }) =>
          entityId === added?.id && parentFolderId === spring.id,
      );
    }, 'the YouTube track was not filed in Spring');
    pass('A pasted link becomes a track named from YouTube, filed in Spring');

    await page
      .getByLabel('Done', { exact: true })
      .filter({ visible: true })
      .last()
      .click();

    // YouTube videos are their own type (youtube-track-type 2.5): the YouTube
    // view lists the video and Tracks does not.
    await page.getByText('YouTube', { exact: true }).first().click();
    await page
      .getByText('Saved YouTube videos (1)', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await visibleText(page, TITLE).waitFor({ timeout: WAIT_MS });
    await page.getByText('Tracks', { exact: true }).first().click();
    await page
      .getByText(/^Saved rehearsal tracks/)
      .first()
      .waitFor({ timeout: WAIT_MS });
    assert.equal(
      await page
        .getByText(TITLE, { exact: true })
        .filter({ visible: true })
        .count(),
      0,
      'Tracks lists the YouTube video',
    );
    await shot('youtube-view');
    pass('The YouTube view lists the video, and Tracks leaves it out');

    await page.getByText('Files', { exact: true }).first().click();

    if (
      (await page
        .getByText(TITLE, { exact: true })
        .filter({ visible: true })
        .count()) === 0
    ) {
      await visibleText(page, 'Spring').click();
    }

    await page.evaluate(RECORD_OPEN);
    await openTrackMenu(page, TITLE);
    await page
      .getByText('Open in YouTube', { exact: true })
      .last()
      .waitFor({ timeout: WAIT_MS });

    for (const hidden of ['Keep offline', 'Open in Google Drive', 'Intro']) {
      assert.equal(
        await page
          .getByText(hidden, { exact: true })
          .filter({ visible: true })
          .count(),
        0,
        `${hidden} is offered for a YouTube track`,
      );
    }

    await chooseMenuItem(page, 'Open in YouTube');
    await waitUntil(
      async () =>
        (await page.evaluate<string[]>('window.__opened')).includes(WATCH_URL),
      'Open in YouTube did not open the video',
    );
    pass('Its menu offers Open in YouTube, and no Drive or offline actions');

    await visibleText(page, TITLE).click();

    const host = page.locator('#youtube-player-host');

    await host
      .getByText(`YouTube stand-in ${VIDEO_ID}`)
      .waitFor({ timeout: WAIT_MS * 2 });
    await waitUntil(
      async () => (await stubCalls()).includes('playVideo'),
      'the app did not start YouTube’s player',
    );

    const box = await host.boundingBox();

    assert.ok(
      box !== null && box.width >= 200 && box.height >= 200,
      `the player is ${JSON.stringify(box)}, smaller than 200 by 200`,
    );
    await page
      .getByTestId('playback-plain-track')
      .filter({ visible: true })
      .first()
      .waitFor({ timeout: WAIT_MS });

    if ((await page.getByText(/Waveform not available/).count()) > 0) {
      throw new Error('the waveform still shows a note for YouTube');
    }

    await shot('youtube-playing');
    pass('Playing it shows YouTube’s player at 200 px or more, and plays');

    // Small video (youtube-track-type 4.1): the player shrinks to YouTube's
    // 200 by 200 px minimum, and the button switches it back.
    await page.getByText('Smaller video', { exact: true }).last().click();
    await waitUntil(async () => {
      const small = await host.boundingBox();

      return (
        small !== null &&
        Math.round(small.width) === 200 &&
        Math.round(small.height) === 200
      );
    }, 'Smaller video did not shrink the player to 200 by 200');
    await page.getByText('Larger video', { exact: true }).last().click();
    await waitUntil(async () => {
      const large = await host.boundingBox();

      return large !== null && large.width > 200;
    }, 'Larger video did not bring the player back');
    pass(
      'Smaller video shrinks the player to 200 by 200, and Larger video undoes it',
    );
    pass('A plain track slider stands in for the waveform, with no note');

    // The mini-player's toggle comes first in the page, under the playback
    // screen; the playback screen's own toggle is the last one.
    await page.getByLabel(`Pause ${TITLE}`, { exact: true }).last().click();
    await waitUntil(
      async () => (await stubCalls()).includes('pauseVideo'),
      'the app’s pause did not pause YouTube’s player',
    );
    pass('The app’s pause pauses YouTube’s player');

    // Seek and speed go to YouTube's player through the app's own controls.
    await page.getByLabel('Forward 15 seconds').last().click();
    await waitUntil(
      async () =>
        (await stubCalls()).some((call) => {
          const match = /^seekTo (\d+)$/.exec(call);

          return match !== null && Number(match[1]) >= 14;
        }),
      'Forward 15 seconds did not seek YouTube’s player',
    );
    pass('Forward 15 seconds seeks YouTube’s player');

    await page.getByLabel('Speed 1.00×. Open speed and pitch').last().click();
    await page.getByLabel('Speed', { exact: true }).focus();
    for (let press = 0; press < SPEED_STEP_PRESSES; press += 1) {
      await page.keyboard.press('ArrowLeft');
    }

    await page.getByLabel('Speed 0.50×').first().waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => (await stubCalls()).includes('setPlaybackRate 0.5'),
      'the speed did not reach YouTube’s player',
    );
    await page.getByLabel('Close speed and pitch').click();
    pass('Speed 0.50× sets YouTube’s playback rate');
  },
});
