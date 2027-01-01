import { readFileSync } from 'node:fs';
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
import { waitForTrack, waitUntil } from './page-helpers';
import { C4_HZ, expectTone, holdKey } from './piano-helpers';
import { LANDSCAPE } from './safe-area-helpers';
import { runScenario } from './scenario-runner';

// Practising from a score with no track (sheet-music-library batch 2): saved
// sheet music opens from Files with nothing loaded to play, and the viewer
// offers Pitch detection and Piano in place of play. A key sounds, and the
// fake microphone's sung notes are marked on the MusicXML score. A PDF gets
// the same two tools. Checked on a phone upright, on its side, and a desktop.
const WAIT_MS = 20_000;
const PHONE = { height: 844, width: 390 };
const DESKTOP = { height: 800, width: 1280 };
const TOLERANCE = 1;
const ZOOM_VALUE = /^\d+%$/;
const MARK_STYLE = 'style[data-score-pitch-marks]';
const XML_URL = 'https://mock-scores.test/arrangement.musicxml';
const PDF_URL = 'https://mock-scores.test/soprano.pdf';
const PDF_FIXTURE =
  'packages/mobile-rehearsal-player/src/test-support/fixtures/snow-soprano-four-pages.pdf';

const score = buildMockSavedSheetMusic(
  buildMockPdfSheetMusic('Arrangement', XML_URL, { format: 'musicxml' }),
);
const pdf = buildMockSavedSheetMusic(
  buildMockPdfSheetMusic('Soprano score', PDF_URL),
);

const NOTE_HOLD_MS = 1200;
/** The middle of a mid-range notehead the pointer can reach, or null. */
const VISIBLE_NOTEHEAD = `(() => {
  for (const head of document.querySelectorAll('svg [data-midi]')) {
    const midi = Number(head.getAttribute('data-midi'));
    const box = head.getBoundingClientRect();
    const x = (box.left + box.right) / 2;
    const y = (box.top + box.bottom) / 2;
    if (midi >= 57 && midi <= 76 && document.elementFromPoint(x, y)?.closest('svg')?.contains(head)) {
      return { midi, x, y };
    }
  }
  return null;
})()`;
const midiToHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

const hasMarks = `(document.querySelector('${MARK_STYLE}')?.textContent ?? '').includes('data-midi')`;

const openSaved = async (page: Page, name: string) => {
  await page.getByText(name, { exact: true }).first().click();
  await page.getByLabel('Close sheet music').waitFor({ timeout: WAIT_MS });
};

const toolButton = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

/** The toolbar's buttons share one line (a row) and stay inside the window. */
const expectOneRow = async (page: Page, names: string[]) => {
  const width = page.viewportSize()?.width ?? 0;
  const boxes = await Promise.all(
    names.map(async (name) => ({
      box: await toolButton(page, name).boundingBox(),
      name,
    })),
  );
  const [first] = boxes;

  for (const { box, name } of boxes) {
    if (!box || box.x < 0 || box.x + box.width > width + TOLERANCE) {
      throw new Error(`"${name}" is not inside the ${width} px window`);
    }

    if (Math.abs(box.y - (first?.box?.y ?? 0)) > TOLERANCE) {
      throw new Error(`"${name}" wrapped to another line at ${width} px`);
    }
  }
};

void runScenario({
  audioTap: true,
  drive: { state: 'authorized' },
  library: {
    playlists: [],
    sheetMusic: [score, pdf],
    sources: [buildMockSource('Alto Part')],
  },
  microphone: true,
  steps: async ({ page, pass, session, shot }) => {
    await waitForTrack(page, 'Alto Part');
    await page.getByText('Sheet music · MusicXML').first().waitFor({
      timeout: WAIT_MS,
    });
    await shot('1-files');

    // The tab bar behind the viewer has a Practice tools button of its own, so
    // what counts is that opening the score adds none.
    const countButtons = () =>
      Promise.all(
        ['Play', 'Practice tools', 'Recording'].map((name) =>
          toolButton(page, name).count(),
        ),
      );
    const before = (await countButtons()).join();

    await openSaved(page, 'Arrangement');
    await page.locator('svg [data-midi]').first().waitFor({
      state: 'attached',
      timeout: WAIT_MS,
    });
    await page.getByText('MusicXML · Library', { exact: true }).waitFor({
      timeout: WAIT_MS,
    });

    if ((await countButtons()).join() !== before) {
      throw new Error('the viewer shows play or a tools menu, nothing loaded');
    }
    await expectOneRow(page, [
      'Zoom out',
      'Zoom in',
      'Pitch detection, off',
      'Piano, off',
    ]);
    pass('Saved MusicXML opens with Pitch detection and Piano, and no play');

    await toolButton(page, 'Piano, off').click();
    await holdKey(page, session, 'C4', async () => undefined);
    await expectTone(session, C4_HZ, 'the C4 key over a saved score');
    pass('A piano key sounds with no track loaded');

    const notehead = (await page.evaluate(VISIBLE_NOTEHEAD)) as {
      midi: number;
      x: number;
      y: number;
    } | null;

    if (!notehead) {
      throw new Error('no notehead is in view on the saved score');
    }
    await session.resetAudioOutput();
    await page.mouse.move(notehead.x, notehead.y);
    await page.mouse.down();
    await page.waitForTimeout(NOTE_HOLD_MS);
    await page.mouse.up();
    await expectTone(session, midiToHz(notehead.midi), 'the tapped notehead');
    pass('Tapping a note of the saved score sounds it');

    await toolButton(page, 'Pitch detection, off').click();
    await page
      .getByText('Got it', { exact: true })
      .click({ timeout: 3000 })
      .catch(() => undefined);
    await waitUntil(
      async () => (await page.evaluate(hasMarks)) as boolean,
      'no sung note was marked on the saved score',
      WAIT_MS,
    );
    await shot('2-phone-both-tools');
    pass('A sung note is marked on the saved score');

    await page.setViewportSize(LANDSCAPE);
    await toolButton(page, 'Piano, on').waitFor({ timeout: WAIT_MS });
    await shot('3-phone-sideways');
    await page.setViewportSize(DESKTOP);
    await toolButton(page, 'Piano, on').waitFor({ timeout: WAIT_MS });
    // The score fits itself to the height, so the value is not always 100%.
    await page.getByText(ZOOM_VALUE).waitFor({ timeout: WAIT_MS });
    await shot('4-desktop');
    await page.setViewportSize(PHONE);

    await page.getByLabel('Close sheet music').click();
    await page.getByLabel('Close sheet music').waitFor({
      state: 'detached',
      timeout: WAIT_MS,
    });
    await openSaved(page, 'Soprano score');
    await page.getByLabel('Go to page', { exact: true }).waitFor({
      timeout: WAIT_MS,
    });
    await expectOneRow(page, [
      'Zoom out',
      'Zoom in',
      'Pitch detection, on',
      'Piano, on',
    ]);
    await shot('5-pdf-both-tools');
    pass('A saved PDF keeps both tools in one row on a 390 px phone');
  },
  viewport: PHONE,
  webFiles: {
    [XML_URL]: {
      body: readFixtureBytes(CHOIR_MUSICXML_FILE),
      contentType: 'application/vnd.recordare.musicxml+xml',
    },
    [PDF_URL]: {
      body: readFileSync(PDF_FIXTURE),
      contentType: 'application/pdf',
    },
  },
});
