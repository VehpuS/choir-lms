import type { Locator, Page } from 'playwright';

import {
  buildMockSource,
  buildMockTrackCopy,
  type MockLibrary,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// The Files view's header row (with the select control) and the selection bar
// pin under the Library header once a long folder scrolls past them, so a
// selection can start, select all and cancel mid scroll, on a phone and at a
// desktop width. The controls are moved, not copied (one of each on screen),
// and scrolling back up puts them back in their place in the list.
const WAIT_MS = 5000;
const TRACK_COUNT = 30;
const DESKTOP = { height: 800, width: 1280 };

const trackName = (index: number) => `Track ${String(index).padStart(2, '0')}`;
const sources = Array.from({ length: TRACK_COUNT }, (_, index) =>
  buildMockSource(trackName(index + 1)),
);
const library: MockLibrary = {
  fileLinks: sources.map((source) => buildMockTrackCopy(source)),
  folders: [],
  playlists: [],
  sources,
};

const isInViewport = async (page: Page, locator: Locator) => {
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();

  return (
    box !== null &&
    viewport !== null &&
    box.y >= 0 &&
    box.y + box.height <= viewport.height
  );
};

const expectInViewport = async (page: Page, locator: Locator, what: string) => {
  await waitUntil(
    () => isInViewport(page, locator),
    `${what} is not on screen`,
    WAIT_MS,
  );
};

const expectOne = async (locator: Locator, what: string) => {
  const count = await locator.count();

  if (count !== 1) {
    throw new Error(`expected one ${what}, found ${count}`);
  }
};

/** Scrolls the Library list down so a late row is on screen. */
const scrollTo = async (page: Page, name: string) => {
  await page.getByText(name, { exact: true }).first().scrollIntoViewIfNeeded();
};

/** Scrolls the Library list back to its top with the mouse wheel. */
const scrollToTop = async (page: Page) => {
  const firstRow = page.getByText(trackName(1), { exact: true }).first();

  await firstRow.scrollIntoViewIfNeeded();
  const box = await firstRow.boundingBox();

  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  }

  await page.mouse.wheel(0, -5000);
};

void runScenario({
  library,
  steps: async ({ page, pass, shot }) => {
    await waitForTrack(page, trackName(1));

    const selectControl = page.getByLabel('Select', { exact: true });
    const selectAll = page.getByLabel('Select all');
    const cancel = page
      .getByLabel('Cancel', { exact: true })
      .filter({ visible: true })
      .first();
    const pick = (name: string) =>
      page.getByText(name, { exact: true }).first().click();

    await selectControl.waitFor({ timeout: WAIT_MS });
    const restingBox = await selectControl.boundingBox();

    if (!restingBox) {
      throw new Error('the select control has no box at the top');
    }

    // Phone: scroll far down; the select control stays on screen.
    const lateTrack = trackName(TRACK_COUNT - 5);

    await scrollTo(page, lateTrack);
    await expectInViewport(page, selectControl, 'The select control');
    await expectOne(selectControl, 'select control');
    await shot('1-phone-pinned-header');
    pass('The select control stays at the top after scrolling a long folder');

    // Starting a selection mid scroll works, and the bar pins with it.
    await selectControl.click();
    await page.getByText('0 selected').waitFor({ timeout: WAIT_MS });
    await expectInViewport(page, selectAll, 'Select all');
    await expectInViewport(page, cancel, 'Cancel');
    await expectOne(selectAll, 'Select all');
    await pick(lateTrack);
    await page.getByText('1 selected').waitFor({ timeout: WAIT_MS });
    await shot('2-phone-pinned-selection-bar');
    pass(
      'Selection starts mid scroll and the count, Select all and Cancel stay at the top',
    );

    // Further down, Select all and Cancel still work from the pinned bar.
    await scrollTo(page, trackName(TRACK_COUNT));
    await expectInViewport(page, selectAll, 'Select all');
    await selectAll.click();
    await page
      .getByText(`${TRACK_COUNT} selected`)
      .waitFor({ timeout: WAIT_MS });
    await cancel.click();
    await page
      .getByText(`${TRACK_COUNT} selected`)
      .waitFor({ state: 'hidden', timeout: WAIT_MS });
    await expectInViewport(page, selectControl, 'The select control');
    pass('Select all and Cancel work from the pinned bar');

    // Back at the top, the header sits in its own place again.
    await scrollToTop(page);
    await waitUntil(
      async () => {
        const box = await selectControl.boundingBox();

        return box !== null && Math.abs(box.y - restingBox.y) < 1;
      },
      'the select control did not return to its place at the top',
      WAIT_MS,
    );
    await expectOne(selectControl, 'select control');
    await shot('3-phone-back-at-top');
    pass('Scrolling back up returns the header to its place in the list');

    // Desktop width: the same pinning.
    await page.setViewportSize(DESKTOP);
    await scrollTo(page, trackName(TRACK_COUNT));
    await expectInViewport(page, selectControl, 'The select control (desktop)');
    await selectControl.click();
    await expectInViewport(page, selectAll, 'Select all (desktop)');
    await selectAll.click();
    await page
      .getByText(`${TRACK_COUNT} selected`)
      .waitFor({ timeout: WAIT_MS });
    await shot('4-desktop-pinned-selection-bar');
    await cancel.click();
    pass('The header and selection bar pin at a desktop width too');
  },
});
