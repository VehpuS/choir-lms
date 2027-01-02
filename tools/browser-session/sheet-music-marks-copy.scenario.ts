// A saved copy with marks (sheet-music-marks-more): a PDF keeps its pages and
// gets one for the comments; a score opened from its row's options is laid out
// on A4 pages, or saved as a picture of one. The saved files are opened here and
// looked at: how many pages, how large, and whether the marks are on them.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import type { Page } from 'playwright';

import {
  CHOIR_MUSICXML_FILE,
  readFixtureBytes,
} from '../../packages/mobile-rehearsal-player/src/test-support/fixtures/choir-fixtures';
import {
  buildMockPdfSheetMusic,
  buildMockSavedSheetMusic,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { buildComment, startAnnotating, storeMarks } from './marks-helpers';
import { chooseMenuItem, waitForTrack } from './page-helpers';
import { runScenario } from './scenario-runner';

const SCORE_URL = 'https://mock-scores.test/arrangement.musicxml';
const PDF_URL = 'https://mock-scores.test/soprano.pdf';
const PDF_FIXTURE =
  'packages/mobile-rehearsal-player/src/test-support/fixtures/snow-soprano-four-pages.pdf';
const TRACK_NAME = 'Tenor Part';
const SCORE_NAME = 'Library score';
const PDF_NAME = 'Soprano score';
const COPY_LABEL = 'Save a copy with marks';
const WAIT_MS = 20_000;
/** A long score on a slow machine. */
const SAVE_WAIT_MS = 90_000;
const OUTPUT = 'browser-session-output';
const A4 = [595, 842];
/** A color that no score has, to find a mark by. */
const MARK_COLOR = '#d92d20';

const score = buildMockPdfSheetMusic(SCORE_NAME, SCORE_URL, {
  format: 'musicxml',
});
const pdf = buildMockPdfSheetMusic(PDF_NAME, PDF_URL);

/** Presses `label`, and gives the file that the browser saved. */
const saveFile = async (page: Page, label: string) => {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: SAVE_WAIT_MS }),
    page.getByRole('button', { name: label }).last().click(),
  ]);
  const chunks: Buffer[] = [];

  for await (const chunk of await download.createReadStream()) {
    chunks.push(chunk as Buffer);
  }

  const bytes = Buffer.concat(chunks);
  const name = download.suggestedFilename();

  // Kept beside the screenshots, to look at the file as a person would.
  mkdirSync(OUTPUT, { recursive: true });
  writeFileSync(`${OUTPUT}/${name}`, bytes);

  return { bytes, name };
};

/** The pages of a saved PDF, in points. Its own spec opens one with pdf.js. */
const pageSizes = (bytes: Buffer) =>
  [
    ...bytes
      .toString('latin1')
      .matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g),
  ].map(([, width, height]) => [
    Math.round(Number(width)),
    Math.round(Number(height)),
  ]);

/** How many pixels of a picture have the mark's color, near enough for a JPEG. */
const countMarked = (page: Page, source: string) =>
  page.evaluate(async (address) => {
    const picture = new Image();

    picture.src = address;
    await picture.decode();

    const canvas = document.createElement('canvas');

    canvas.width = picture.naturalWidth;
    canvas.height = picture.naturalHeight;

    const context = canvas.getContext('2d');

    context?.drawImage(picture, 0, 0);

    const { data } = context?.getImageData(
      0,
      0,
      canvas.width,
      canvas.height,
    ) ?? { data: new Uint8ClampedArray() };
    let count = 0;

    for (let index = 0; index < data.length; index += 4) {
      if (
        Math.abs((data[index] ?? 0) - 217) < 12 &&
        Math.abs((data[index + 1] ?? 0) - 45) < 12 &&
        Math.abs((data[index + 2] ?? 0) - 32) < 12
      ) {
        count += 1;
      }
    }

    return count;
  }, source);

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
    const waitForPreview = () =>
      page
        .getByLabel('The page that will be saved')
        .locator('canvas')
        .first()
        .waitFor({ timeout: SAVE_WAIT_MS });
    const waitForClosed = () =>
      page
        .getByText(COPY_LABEL, { exact: true })
        .waitFor({ state: 'hidden', timeout: WAIT_MS });

    await waitForTrack(page, TRACK_NAME);
    await storeMarks(page, [
      {
        location: score.location,
        marks: [
          {
            anchor: { kind: 'staff', partId: 'P1', staff: 0 },
            color: MARK_COLOR,
            createdAt: '2027-01-02T00:00:00.000Z',
            id: 'line',
            kind: 'line',
            points: [
              [1.5, 6],
              [6.5, 6],
            ],
            shape: 'line',
            width: 6,
          },
          buildComment('note', 'Breathe together', {
            anchor: { kind: 'staff', partId: 'P1', staff: 0 },
            at: [2.5, -1],
          }),
        ],
      },
      {
        location: pdf.location,
        marks: [
          buildComment('third', 'לנשום כאן', {
            anchor: { kind: 'page', page: 2 },
            at: [0.5, 0.3],
          }),
        ],
      },
    ]);
    await page.reload();
    await waitForTrack(page, TRACK_NAME);
    await page.getByLabel('Show Sheet music library view').click();

    await page.getByText(PDF_NAME, { exact: true }).first().click();
    await page.locator('canvas').first().waitFor({ timeout: WAIT_MS });
    await startAnnotating(page);
    await page.getByLabel('More for marks', { exact: true }).last().click();
    await chooseMenuItem(page, COPY_LABEL);
    await waitForPreview();
    await shot('1-copy-of-a-pdf');

    const marked = await saveFile(page, 'Save PDF');

    assert.equal(marked.name, `${PDF_NAME} with marks.pdf`);
    assert.deepEqual(pageSizes(marked.bytes), [A4, A4, A4, A4, A4]);
    await waitForClosed();
    pass('A marked PDF is saved with its four pages and one for the comments');

    await page.getByText('Done', { exact: true }).last().click();
    await page.getByLabel('Close sheet music').click();
    await page.getByLabel(`${SCORE_NAME} options`).first().click();
    await chooseMenuItem(page, COPY_LABEL);
    await waitForPreview();
    await shot('2-copy-of-a-score');

    const paper = await saveFile(page, 'Save PDF');
    const sizes = pageSizes(paper.bytes);

    assert.equal(paper.name, `${SCORE_NAME} with marks.pdf`);
    assert.ok(sizes.length > 5, `the score has ${sizes.length} pages`);
    assert.ok(
      sizes.every(([width, height]) => width === A4[0] && height === A4[1]),
    );
    await waitForClosed();
    pass('A score is saved on A4 pages, from its options in the library');

    await startAnnotating(page);
    await page.getByLabel('More for marks', { exact: true }).last().click();
    await chooseMenuItem(page, COPY_LABEL);
    await page.getByText('Picture, this page', { exact: true }).click();
    await waitForPreview();
    await page.waitForTimeout(1000);
    await shot('3-picture');

    const picture = await saveFile(page, 'Save picture');
    const redPixels = await countMarked(
      page,
      `data:image/png;base64,${picture.bytes.toString('base64')}`,
    );

    assert.equal(picture.name, `${SCORE_NAME} with marks.png`);
    // The line runs over several bars, in two rows or one.
    assert.ok(redPixels > 2000, `only ${redPixels} pixels of the mark`);
    pass('A picture of the page has the mark drawn on it');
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
