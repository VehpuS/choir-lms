// Marks on a PDF with a finger (sheet-music-marks): one finger draws without
// scrolling the page, two scroll without drawing, the mark keeps its place on
// its page in another layout, a phone on its side has every tool in view, and a
// finger still draws after the phone turns while annotating.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import type { SheetMusicMark } from '@org/audio-library-models';

import {
  buildMockPdfSheetMusic,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import {
  readStoredMarks,
  scoreArea,
  scoreBox,
  startAnnotating,
  waitForMarks,
} from './marks-helpers';
import { openTrackMenu, waitForTrack } from './page-helpers';
import { LANDSCAPE } from './safe-area-helpers';
import { runScenario } from './scenario-runner';

const SCORE_URL = 'https://mock-scores.test/soprano.pdf';
const SCORE_FIXTURE =
  'packages/mobile-rehearsal-player/src/test-support/fixtures/snow-soprano-four-pages.pdf';
const TRACK_NAME = 'Soprano Part';
const WAIT_MS = 15_000;
const STROKE_SELECTOR = '[data-marks-layer] path[stroke-linecap="round"]';
/** How far a mark may sit from where its page says, in pixels. */
const PLACE_TOLERANCE = 3;

type Spot = { x: number; y: number };

const firstPoint = (mark: SheetMusicMark | undefined) =>
  mark && 'points' in mark ? mark.points[0] : undefined;

void runScenario({
  library: {
    playlists: [],
    sources: [
      buildMockSource(TRACK_NAME, {
        sheetMusic: [buildMockPdfSheetMusic('Soprano score', SCORE_URL)],
      }),
    ],
  },
  requires: ['chromium'],
  steps: async ({ page, pass, shot }) => {
    const cdp = await page.context().newCDPSession(page);
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      touchPoints: Spot[],
    ) => cdp.send('Input.dispatchTouchEvent', { touchPoints, type });
    const scrollTop = () =>
      scoreArea(page).evaluate(
        (node) => (node as unknown as { scrollTop: number }).scrollTop,
      );

    const upright = page.viewportSize() ?? { height: 844, width: 390 };

    await waitForTrack(page, TRACK_NAME);
    await openTrackMenu(page, TRACK_NAME);
    await page.getByText('Sheet music', { exact: true }).last().click();
    await page.getByText('View', { exact: true }).first().click();
    await page.locator('canvas').first().waitFor({ timeout: WAIT_MS });
    await startAnnotating(page);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });

    // One finger, downwards: the way that would scroll the page.
    const box = await scoreBox(page);
    const at = (x: number, y: number): Spot => ({
      x: box.x + x,
      y: box.y + y,
    });

    await touch('touchStart', [at(100, 250)]);
    for (let step = 1; step <= 10; step += 1) {
      await touch('touchMove', [at(100 + step * 6, 250 - step * 14)]);
    }
    await touch('touchEnd', []);
    const [drawn] = await waitForMarks(
      page,
      (marks) => marks.length === 1,
      'a finger did not draw',
    );
    assert.equal(await scrollTop(), 0, 'drawing scrolled the page');
    assert.deepEqual(drawn?.anchor, { kind: 'page', page: 0 });
    await shot('1-finger');
    pass('One finger draws on a page and does not scroll it');

    await touch('touchStart', [at(120, 300)]);
    await touch('touchStart', [at(120, 300), at(200, 300)]);
    for (let step = 1; step <= 10; step += 1) {
      await touch('touchMove', [
        at(120, 300 - step * 15),
        at(200, 300 - step * 15),
      ]);
    }
    await touch('touchEnd', []);
    await page.waitForTimeout(400);
    assert.ok((await scrollTop()) > 100, 'two fingers did not scroll');
    assert.equal((await readStoredMarks(page))[0]?.marks.length, 1);
    pass('Two fingers scroll, and leave no mark');

    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await page.getByText('Done', { exact: true }).last().click();
    await page.getByLabel('Layout', { exact: true }).click();
    await page.getByText('Pages', { exact: true }).click();
    await page.getByRole('button', { name: 'Done' }).last().click();
    await page.waitForTimeout(800);
    // The mark is where the page's own box puts it, in the new layout too.
    const pageBox = await page.locator('canvas').first().boundingBox();
    const markBox = await page.locator(STROKE_SELECTOR).boundingBox();
    const point = firstPoint(drawn);

    assert.ok(pageBox && markBox && point);
    assert.ok(
      Math.abs(pageBox.x + point[0] * pageBox.width - markBox.x) <
        PLACE_TOLERANCE,
      `the mark is at ${markBox.x}, its page at ${pageBox.x}`,
    );
    await shot('2-pages-layout');
    pass('The mark keeps its place on the page in another layout');

    await page.setViewportSize(LANDSCAPE);
    await page.getByLabel('Annotate', { exact: true }).waitFor({
      timeout: WAIT_MS,
    });
    await page.waitForTimeout(600);
    await shot('3-landscape-reading');
    await startAnnotating(page);
    for (const tool of [
      'Select',
      'Pen',
      'Highlighter',
      'Text',
      'Comment',
      'Eraser',
      'Undo',
      'More for marks',
    ]) {
      const toolBox = await page
        .getByLabel(tool, { exact: true })
        .last()
        .boundingBox();

      assert.ok(
        toolBox && toolBox.y + toolBox.height <= LANDSCAPE.height,
        `${tool} is not in view on a phone on its side`,
      );
    }
    await shot('4-landscape-annotating');
    pass('A phone on its side shows every tool at once');

    // Turning the phone draws the pages anew, with the tool still in hand.
    await page.setViewportSize(upright);
    await page.getByLabel('Eraser', { exact: true }).last().waitFor({
      timeout: WAIT_MS,
    });
    await page.waitForTimeout(1000);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });

    const turned = await scoreBox(page);
    const scrolledTo = await scrollTop();
    const spot = (step: number): Spot => ({
      x: turned.x + 100 + step * 6,
      y: turned.y + 250 - step * 14,
    });

    await touch('touchStart', [spot(0)]);
    for (let step = 1; step <= 10; step += 1) {
      await touch('touchMove', [spot(step)]);
    }
    await touch('touchEnd', []);
    await waitForMarks(
      page,
      (marks) => marks.length === 2,
      'a finger did not draw after the phone turned',
    );
    assert.equal(await scrollTop(), scrolledTo, 'drawing scrolled the page');
    await shot('5-turned-back');
    pass('A finger still draws after the phone turns while annotating');
  },
  webFiles: {
    [SCORE_URL]: {
      body: readFileSync(SCORE_FIXTURE),
      contentType: 'application/pdf',
    },
  },
});
