import assert from 'node:assert/strict';
import type { Locator } from 'playwright';

import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { openTrackMenu, visibleText, waitUntil } from './page-helpers';
import { settledBox } from './safe-area-helpers';
import { runScenario } from './scenario-runner';
import { YOUTUBE_PLAYER_STUB_FILES } from './youtube-player-stub';

// The small YouTube player (openspec/changes/youtube-small-player): a video
// keeps playing, whole and with nothing over it, while Up next, the shell, a
// menu, a sheet, the next video, a phone on its side and a wide window take
// turns. A stand-in for YouTube's player records what the app asks of it, so a
// pause or a reload on the way shows in its calls.
const PORTRAIT = { height: 844, width: 390 };
const LANDSCAPE = { height: 390, width: 844 };
const DESKTOP = { height: 800, width: 1280 };
const WAIT_MS = 5000;
const VIDEO_PX = 200;
const WIDE_VIDEO_PX = 356;
const DRAG = { x: 60, y: -120 };
const TOLERANCE_PX = 2;

type Box = { height: number; width: number; x: number; y: number };

const buildVideo = (name: string, youtubeVideoId: string) =>
  buildMockSource(name, {
    driveFileId: undefined,
    durationMs: 60_000,
    extension: undefined,
    mimeType: 'video/x-youtube',
    provider: undefined,
    youtubeVideoId,
  } as unknown as Parameters<typeof buildMockSource>[1]);
const first = buildVideo('A warm-up', 'dQw4w9WgXcQ');
const second = buildVideo('B warm-up', 'VIDEO_ID_02');

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

const isNear = (a: number, b: number) => Math.abs(a - b) <= TOLERANCE_PX;

void runScenario({
  drive: { state: 'authorized' },
  library: { playlists: [], sources: [first, second] },
  webFiles: YOUTUBE_PLAYER_STUB_FILES,
  steps: async ({ page, pass, shot }) => {
    const host = page.locator('#youtube-player-host');
    const strip = {
      close: page.getByLabel('Close the video', { exact: true }),
      move: page.getByLabel('Move the video', { exact: true }),
      open: page.getByLabel('Open the full player', { exact: true }),
    };
    const calls = () => page.evaluate<string[]>('window.__ytStub.calls');
    const count = async (call: string) =>
      (await calls()).filter((made) => made === call).length;
    const isPlaying = () =>
      page.evaluate<boolean>('window.__ytStub.players[0].state === 1');
    const boxOf = async (target: Locator, name: string): Promise<Box> => {
      const box = await settledBox(target);

      assert.ok(box, `${name} is not on screen`);

      return box;
    };
    // Whole, in the window, and the topmost thing at its corners and centre.
    const videoBox = async (where: string) => {
      const box = await boxOf(host, `the video (${where})`);
      const window = page.viewportSize() ?? PORTRAIT;

      assert.ok(
        box.width >= VIDEO_PX && box.height >= VIDEO_PX,
        `${where}: the video is ${box.width} by ${box.height}`,
      );
      assert.ok(
        box.x >= 0 &&
          box.y >= 0 &&
          box.x + box.width <= window.width &&
          box.y + box.height <= window.height,
        `${where}: the video leaves the window: ${JSON.stringify(box)}`,
      );

      // What covers it, or null.
      const cover = await host.evaluate((element) => {
        const { height, left, top, width } = element.getBoundingClientRect();
        const inset = 14;

        for (const [x, y] of [
          [left + inset, top + inset],
          [left + width - inset, top + inset],
          [left + width / 2, top + height / 2],
          [left + inset, top + height - inset],
          [left + width - inset, top + height - inset],
        ]) {
          const hit = document.elementFromPoint(x, y);

          if (hit === null || !element.contains(hit)) {
            return `${x},${y}: ${hit?.outerHTML.slice(0, 200) ?? 'nothing'}`;
          }
        }

        return null;
      });

      assert.equal(cover, null, `${where}: the video is covered at ${cover}`);

      return box;
    };
    const expectStillPlaying = async (where: string, pauses = 0) => {
      assert.equal(await isPlaying(), true, `${where}: the video stopped`);
      assert.equal(
        await count('pauseVideo'),
        pauses,
        `${where}: the video was paused on the way`,
      );
      assert.equal(
        await page.evaluate<number>('window.__ytStub.players.length'),
        1,
        `${where}: the player was built again`,
      );
    };

    await page.getByText('YouTube', { exact: true }).first().click();
    await page
      .getByText('Play all', { exact: true })
      .filter({ visible: true })
      .first()
      .click();
    await page.getByLabel('Dismiss playback').waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => (await calls()).includes('playVideo') && (await isPlaying()),
      'the first video did not start',
    );
    // The first load may ask for a pause of its own before the video starts.
    const startPauses = await count('pauseVideo');

    await page.getByLabel('Show queue').click();
    await strip.open.waitFor({ timeout: WAIT_MS });

    const overQueue = await videoBox('over Up next');
    const queueTitle = await boxOf(
      page.getByLabel(/^Dismiss queue/).last(),
      'the close button of Up next',
    );

    assert.ok(
      overQueue.y + overQueue.height <= queueTitle.y,
      'Up next is not below the video',
    );
    await expectStillPlaying('over Up next', startPauses);
    await shot('1-up-next');
    pass('Up next opens below the video, which keeps playing');

    await page
      .getByLabel(/^Dismiss queue/)
      .last()
      .click();
    await page.getByLabel(/^Now playing:/).waitFor({ timeout: WAIT_MS });
    await waitUntil(async () => {
      const box = await host.boundingBox();

      return box !== null && box.y > PORTRAIT.height / 3;
    }, 'the video did not go to the corner');

    const inCorner = await videoBox('minimized');
    const miniPlayer = await boxOf(
      page.getByLabel(/^Now playing:/),
      'the mini-player',
    );

    assert.ok(isNear(inCorner.width, VIDEO_PX), 'it is not 200 px wide');
    assert.ok(isNear(inCorner.height, VIDEO_PX), 'it is not 200 px high');
    assert.ok(inCorner.x < PORTRAIT.width / 4, 'it is not on the left');
    assert.ok(
      inCorner.y + inCorner.height <= miniPlayer.y,
      'it is not above the mini-player',
    );

    for (const [name, button] of Object.entries(strip)) {
      assert.equal(
        overlaps(await boxOf(button, `the ${name} button`), inCorner),
        false,
        `the ${name} button is on the video`,
      );
    }

    await expectStillPlaying('minimized', startPauses);
    await shot('2-minimized');
    pass('Minimized, the video plays on at 200 by 200 above the mini-player');

    await page.getByLabel('Practice tools', { exact: true }).click();

    const menuRow = await boxOf(
      page.getByLabel('Piano, off'),
      'the Practice tools menu',
    );

    assert.equal(
      overlaps(await videoBox('beside Practice tools'), menuRow),
      false,
      'the video is on the Practice tools menu',
    );
    await expectStillPlaying('beside Practice tools', startPauses);
    await shot('3-practice-tools');
    await page.getByLabel('Close practice tools').first().click();
    pass('The Practice tools menu and the video keep clear of each other');

    await openTrackMenu(page, second.name);

    const menuItem = page.getByText('Open in YouTube', { exact: true }).last();

    await menuItem.waitFor({ timeout: WAIT_MS });
    await waitUntil(async () => {
      const box = await host.boundingBox();

      return box !== null && box.y < PORTRAIT.height / 4;
    }, 'the video did not go above the menu');

    const overMenu = await videoBox('over a menu');

    assert.ok(
      overMenu.y + overMenu.height <= (await boxOf(menuItem, 'the menu')).y,
      'the menu is not below the video',
    );
    await expectStillPlaying('over a menu', startPauses);
    await shot('4-menu');
    await page.keyboard.press('Escape');
    await menuItem.waitFor({ state: 'hidden', timeout: WAIT_MS });
    await waitUntil(async () => {
      const box = await host.boundingBox();

      return box !== null && isNear(box.y, inCorner.y);
    }, 'the video did not go back to the corner');
    pass('A menu opens below the video, and closing it sends the video back');

    const grip = await boxOf(strip.move, 'the grip');
    const from = {
      x: grip.x + grip.width / 2,
      y: grip.y + grip.height / 2,
    };

    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + DRAG.x, from.y + DRAG.y, { steps: 5 });
    await page.mouse.up();

    const dragged = await videoBox('dragged');

    assert.ok(
      isNear(dragged.x, inCorner.x + DRAG.x) &&
        isNear(dragged.y, inCorner.y + DRAG.y),
      `it moved to ${JSON.stringify(dragged)} from ${JSON.stringify(inCorner)}`,
    );
    await expectStillPlaying('dragged', startPauses);
    pass('Dragging its grip moves the video, which plays on');

    // The first video ends: the queue moves on, and stays small.
    await page.evaluate('window.__ytStub.players[0].emit(0)');
    await waitUntil(
      async () =>
        (await calls()).includes('cueVideoById VIDEO_ID_02') &&
        (await isPlaying()),
      'the next video did not start',
    );
    await page
      .getByLabel(/^Now playing: B warm-up/)
      .waitFor({ timeout: WAIT_MS });
    assert.equal(await page.getByLabel('Dismiss playback').count(), 0);

    const next = await videoBox('the next video');

    assert.ok(isNear(next.y, dragged.y), 'the next video is not where it was');
    await shot('5-next-video');
    pass('The next video of the queue plays in the small player');

    const pausesBefore = await count('pauseVideo');

    await page.setViewportSize(LANDSCAPE);

    const slot = page.getByTestId('youtube-pane-slot');

    await slot.waitFor({ timeout: WAIT_MS });

    const inPane = await videoBox('in the side pane');
    const slotBox = await boxOf(slot, 'the slot in the side pane');

    assert.ok(
      isNear(inPane.x, slotBox.x) && isNear(inPane.y, slotBox.y),
      'the video is not in the side pane',
    );

    const pause = await boxOf(
      page.getByLabel(`Pause ${second.name}`).last(),
      'the pause button of the side pane',
    );

    assert.ok(
      pause.y >= inPane.y + inPane.height &&
        pause.y + pause.height <= LANDSCAPE.height,
      'the pause button of the side pane is cut off',
    );
    await expectStillPlaying('in the side pane', pausesBefore);
    await shot('6-landscape');
    pass('On its side the video plays in the Now Playing pane');

    await page.setViewportSize(DESKTOP);
    await strip.close.waitFor({ timeout: WAIT_MS });
    assert.ok(
      isNear((await videoBox('in a wide window')).width, WIDE_VIDEO_PX),
      'the video is not 16:9 in a wide window',
    );
    await expectStillPlaying('in a wide window', pausesBefore);
    await shot('7-desktop');
    pass('A wide window shows the whole 16:9 picture');

    await strip.close.click();
    await waitUntil(
      async () => (await count('pauseVideo')) > pausesBefore,
      'closing it did not pause the video',
    );
    await strip.close.waitFor({ state: 'detached', timeout: WAIT_MS });
    assert.equal(await host.isVisible(), false, 'the closed video still shows');
    await visibleText(page, second.name).waitFor({ timeout: WAIT_MS });

    await page.getByLabel(`Resume ${second.name}`).last().click();
    await strip.close.waitFor({ timeout: WAIT_MS });
    await waitUntil(isPlaying, 'play did not start the closed video again');
    await videoBox('started again');
    pass('Close pauses it, and play in the mini-player brings it back');

    await strip.open.click();
    await page.getByLabel('Dismiss playback').waitFor({ timeout: WAIT_MS });
    await waitUntil(async () => {
      const box = await host.boundingBox();
      const full = await page.getByTestId('youtube-player-slot').boundingBox();

      return box !== null && full !== null && isNear(box.y, full.y);
    }, 'the video did not go back to the playback screen');
    assert.equal(await isPlaying(), true);
    pass('Open brings the playback screen back, with the video playing');
  },
});
