// The list of comments (sheet-music-marks-more): on a score it names bar and
// part, and a jump to a comment on a hidden part shows the part with its pin in
// view; on a PDF it names the page, and a jump turns to it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  CHOIR_MUSICXML_FILE,
  readFixtureBytes,
} from '../../packages/mobile-rehearsal-player/src/test-support/fixtures/choir-fixtures';
import {
  buildMockPdfSheetMusic,
  buildMockSavedSheetMusic,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { buildComment, storeMarks } from './marks-helpers';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

const SCORE_URL = 'https://mock-scores.test/arrangement.musicxml';
const PDF_URL = 'https://mock-scores.test/soprano.pdf';
const PDF_FIXTURE =
  'packages/mobile-rehearsal-player/src/test-support/fixtures/snow-soprano-four-pages.pdf';
const TRACK_NAME = 'Tenor Part';
const SCORE_NAME = 'Library score';
const PDF_NAME = 'Soprano score';
const WAIT_MS = 20_000;

const score = buildMockPdfSheetMusic(SCORE_NAME, SCORE_URL, {
  format: 'musicxml',
  partSelection: { include: ['0:Soprano'] },
});
const pdf = buildMockPdfSheetMusic(PDF_NAME, PDF_URL);

void runScenario({
  library: {
    playlists: [],
    sheetMusic: [
      buildMockSavedSheetMusic(score),
      buildMockSavedSheetMusic(pdf),
    ],
    sources: [buildMockSource(TRACK_NAME)],
  },
  steps: async ({ page, pass, shot }) => {
    const open = async (name: string) => {
      await page.getByText(name, { exact: true }).first().click();
      await page.getByLabel('Annotate', { exact: true }).waitFor({
        timeout: WAIT_MS,
      });
      await page.waitForTimeout(1000);
    };
    const expectPinInView = (id: string) =>
      waitUntil(async () => {
        const pin = page.locator(`[data-mark-id="${id}"]`).first();
        const box = (await pin.count()) ? await pin.boundingBox() : null;
        const size = page.viewportSize();

        return Boolean(
          box &&
          size &&
          box.x > 0 &&
          box.x < size.width &&
          box.y > 0 &&
          box.y < size.height,
        );
      }, `the pin of ${id} is not in view`);

    await waitForTrack(page, TRACK_NAME);
    await storeMarks(page, [
      {
        location: score.location,
        marks: [
          buildComment('late', 'Hold back here', {
            anchor: { kind: 'staff', partId: 'P3', staff: 0 },
            at: [60.5, -1],
          }),
          buildComment('early', 'Breathe together', {
            anchor: { kind: 'staff', partId: 'P1', staff: 0 },
            at: [2.5, -1],
          }),
        ],
      },
      {
        location: pdf.location,
        marks: [
          buildComment('third', 'Turn quickly', {
            anchor: { kind: 'page', page: 2 },
            at: [0.5, 0.3],
          }),
        ],
      },
    ]);
    await page.reload();
    await waitForTrack(page, TRACK_NAME);
    await page.getByLabel('Show Sheet music library view').click();

    await open(SCORE_NAME);
    assert.equal(await page.locator('[data-mark-id="late"]').count(), 0);
    await page.getByLabel('Go to bar or rehearsal mark').click();
    const rows = page.getByLabel(/^Go to comment: /);

    await rows.first().waitFor({ timeout: WAIT_MS });
    assert.deepEqual(
      await rows.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute('aria-label')),
      ),
      [
        'Go to comment: Breathe together, Bar 2 · Soprano',
        'Go to comment: Hold back here, Bar 60 · Alto · hidden now',
      ],
    );
    await shot('1-comments-of-a-score');
    pass('The comments are listed by bar, and a hidden part says so');

    await rows.nth(1).click();
    await expectPinInView('late');
    await shot('2-hidden-part-shown');
    pass('A jump to a comment on a hidden part shows it, with its pin in view');

    await page.getByLabel('Close sheet music').click();
    await open(PDF_NAME);
    await page.getByLabel('Go to page', { exact: true }).first().click();
    await page
      .getByLabel('Go to comment: Turn quickly, Page 3')
      .click({ timeout: WAIT_MS });
    await expectPinInView('third');
    await page.getByText('Page 3 of 4').first().waitFor({ timeout: WAIT_MS });
    await shot('3-page-of-a-comment');
    pass('A jump to a comment on a PDF turns to its page');
  },
  webFiles: {
    [PDF_URL]: {
      body: readFileSync(PDF_FIXTURE),
      contentType: 'application/pdf',
    },
    [SCORE_URL]: {
      body: readFixtureBytes(CHOIR_MUSICXML_FILE),
      contentType: 'application/vnd.recordare.musicxml+xml',
    },
  },
});
