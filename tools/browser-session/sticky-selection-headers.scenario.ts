import type { Page } from 'playwright';

import {
  buildMockLoop,
  buildMockRecording,
  withMockPlaylistItems,
  withMockTags,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';
import {
  buildMockPlaylist,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { openTab, visibleText, waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// Long lists other than Files (`library-files-sticky-selection` covers that):
// browsing Drive in Add, and the Library's Tracks, Loops, Playlists,
// Recordings, an open playlist and an open tag. In each, the row with the
// select control and then the selection bar pin under the screen's header mid
// scroll, there is one of each, and scrolling back up puts them back. In Drive
// the pinned row also goes back a folder, and pins again after a folder opened
// mid scroll swaps the list.
const WAIT_MS = 5000;
const ROW_COUNT = 30;
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const PLAYLIST_NAME = 'Playlist 01';
const TAG = 'Mass';
const DESKTOP = { height: 800, width: 1280 };
// The back and select controls share a row but not a height.
const ROW_TOLERANCE = 8;
const SCROLL_DOWN = 900;
const SCROLL_TO_TOP = -20_000;

const numbered = (label: string) =>
  Array.from(
    { length: ROW_COUNT },
    (_, index) => `${label} ${String(index + 1).padStart(2, '0')}`,
  );

const tracks = numbered('Track').map((name) =>
  withMockTags(buildMockSource(name), [TAG]),
);
const playlists = numbered('Playlist').map((name) => buildMockPlaylist(name));

const driveFolderId = (name: string) => `folder-${name.replace(' ', '-')}`;
const driveFolders = numbered('Folder');
const driveFiles = [
  ...driveFolders.map((name) => ({
    id: driveFolderId(name),
    mimeType: FOLDER_MIME,
    name,
  })),
  ...driveFolders.flatMap((folder) =>
    numbered('Part')
      .slice(0, ROW_COUNT / 2)
      .map((name) => ({
        fileExtension: 'mp3',
        id: `${driveFolderId(folder)}-${name.replace(' ', '-')}`,
        mimeType: 'audio/mpeg',
        modifiedTime: '2026-01-02T00:00:00.000Z',
        name: `${name}.mp3`,
        parents: [driveFolderId(folder)],
        size: '2000000',
      })),
  ),
];

/** A control of the screen in front; the other screens stay mounted. */
const control = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });

const topOf = async (page: Page, label: string) => {
  const found = control(page, label);
  const count = await found.count();

  if (count > 1) {
    throw new Error(`expected one "${label}" on screen, found ${count}`);
  }

  return count === 1 ? ((await found.boundingBox())?.y ?? null) : null;
};

/** Turns the wheel over the middle of the list. */
const scrollBy = async (page: Page, deltaY: number) => {
  const { height, width } = page.viewportSize() ?? DESKTOP;

  await page.mouse.move(width / 2, height / 2);
  await page.mouse.wheel(0, deltaY);
};

/** Scrolls the list down and waits for `label` to rest pinned at the top. */
const expectPinned = async (page: Page, label: string, where: string) => {
  const resting = await topOf(page, label);

  if (resting === null) {
    throw new Error(`"${label}" is not shown at the top of ${where}`);
  }

  await scrollBy(page, SCROLL_DOWN);
  await waitUntil(
    async () => {
      const top = await topOf(page, label);

      return top !== null && top >= 0 && top < resting;
    },
    `"${label}" did not stay at the top of ${where}`,
    WAIT_MS,
  );

  return resting;
};

const expectBackAt = async (page: Page, label: string, resting: number) => {
  await scrollBy(page, SCROLL_TO_TOP);
  await waitUntil(
    async () => {
      const top = await topOf(page, label);

      return top !== null && Math.abs(top - resting) < 1;
    },
    `"${label}" did not go back to its place`,
    WAIT_MS,
  );
};

/**
 * From the top of a long list: the select control pins, starts a selection mid
 * scroll, the bar pins with it, and all goes back in place.
 */
const checkSelectionPins = async (page: Page, where: string) => {
  await control(page, 'Select').waitFor({ timeout: WAIT_MS });
  const resting = await expectPinned(page, 'Select', where);

  await control(page, 'Select').click();
  await visibleText(page, '0 selected').waitFor({ timeout: WAIT_MS });
  await scrollBy(page, SCROLL_DOWN / 2);
  await control(page, 'Select all').click();
  await visibleText(page, `${ROW_COUNT} selected`).waitFor({
    timeout: WAIT_MS,
  });
  await control(page, 'Cancel').click();
  await expectBackAt(page, 'Select', resting);
};

void runScenario({
  drive: { files: driveFiles, state: 'authorized' },
  library: {
    loops: numbered('Loop').map((name) => buildMockLoop(tracks[0], name)),
    playlists: playlists.map((playlist) =>
      playlist.name === PLAYLIST_NAME
        ? withMockPlaylistItems(
            playlist,
            tracks.map((source) => ({ source })),
          )
        : playlist,
    ),
    sources: tracks,
  },
  recordings: numbered('Take').map((name, index) =>
    buildMockRecording(tracks[0], { id: `mock-recording-${index}`, name }),
  ),
  steps: async ({ page, pass, shot }) => {
    const openView = async (view: string) => {
      await page.getByLabel(`Show ${view} library view`).click();
    };

    await waitForTrack(page, 'Track 01');

    for (const view of ['Tracks', 'Loops', 'Playlists', 'Recordings']) {
      await openView(view);
      await checkSelectionPins(page, view);
      pass(`${view}: the select control and selection bar pin mid scroll`);
    }

    await openView('Tracks');
    await expectPinned(page, 'Select', 'Tracks');
    await shot('1-tracks-pinned');
    await control(page, 'Select').click();
    await visibleText(page, '0 selected').waitFor({ timeout: WAIT_MS });
    await shot('2-tracks-selecting');
    await control(page, 'Cancel').click();
    await scrollBy(page, SCROLL_TO_TOP);

    await openView('Playlists');
    await visibleText(page, PLAYLIST_NAME).click();
    await page
      .getByLabel('Close playlist detail')
      .waitFor({ timeout: WAIT_MS });
    await checkSelectionPins(page, 'an open playlist');
    await page.getByLabel('Close playlist detail').click();
    pass('An open playlist pins its Items row and selection bar');

    await openView('Tags');
    await visibleText(page, TAG).click();
    await page.getByLabel('Close tag detail').waitFor({ timeout: WAIT_MS });
    await checkSelectionPins(page, 'an open tag');
    await page.getByLabel('Close tag detail').click();
    pass('An open tag pins its Items row and selection bar');

    // Drive: the folder row and the selection bar.
    await openTab(page, 'Add');
    await visibleText(page, 'Folder 01').waitFor({ timeout: WAIT_MS });
    const driveResting = await expectPinned(page, 'Select', 'My Drive');

    await shot('3-drive-pinned');
    await control(page, 'Select').click();
    await visibleText(page, '0 selected').waitFor({ timeout: WAIT_MS });
    await scrollBy(page, SCROLL_DOWN / 2);
    await visibleText(page, 'Folder 28').click();
    await visibleText(page, '1 selected').waitFor({ timeout: WAIT_MS });
    await shot('4-drive-selecting');
    await control(page, 'Cancel').click();
    pass('Drive: selecting starts and ends mid scroll from the pinned bar');

    // A folder opened mid scroll swaps the list for a shorter one.
    await visibleText(page, 'Folder 28').click();
    await visibleText(page, 'Part 01.mp3').waitFor({ timeout: WAIT_MS });
    await scrollBy(page, SCROLL_TO_TOP);
    await waitUntil(
      async () =>
        Math.abs(
          ((await topOf(page, 'Go to parent folder')) ?? 0) - driveResting,
        ) < ROW_TOLERANCE,
      'the folder row is not in its place in the opened folder',
      WAIT_MS,
    );
    await expectPinned(page, 'Go to parent folder', 'the opened folder');
    await shot('5-drive-folder-pinned');
    await control(page, 'Go to parent folder').click();
    await visibleText(page, 'Folder 01').waitFor({ timeout: WAIT_MS });
    await expectBackAt(page, 'Select', driveResting);
    pass('Drive: the pinned row goes back a folder, and pins in each folder');

    // The two screens keep their own pinned headers.
    await expectPinned(page, 'Select', 'My Drive');
    await openTab(page, 'Library');
    await openView('Tracks');
    await expectPinned(page, 'Select', 'Tracks after Drive');
    await scrollBy(page, SCROLL_TO_TOP);
    await openTab(page, 'Add');
    await expectBackAt(page, 'Select', driveResting);
    pass('Changing tabs mid scroll leaves each screen its own header');

    await page.setViewportSize(DESKTOP);
    await expectPinned(page, 'Select', 'My Drive on a desktop');
    await shot('6-drive-desktop');
    pass('Drive pins its folder row at a desktop width too');
  },
});
