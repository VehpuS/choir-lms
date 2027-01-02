// Marks on a score (sheet-music-marks): drawn, highlighted in a picked color,
// written and commented on a MusicXML score opened from a track; moved to
// another staff, recolored and taken back; the same marks on the library's copy
// after a reload, and hidden while reading. Then a short score, which is drawn
// another way: its marks stay through a zoom and a change of parts.
import assert from 'node:assert/strict';

import type { SheetMusicMark } from '@org/audio-library-models';

import {
  CHOIR_MUSICXML_FILE,
  readFixtureBytes,
} from '../../packages/mobile-rehearsal-player/src/test-support/fixtures/choir-fixtures';
import {
  buildMockPdfSheetMusic,
  buildMockSavedSheetMusic,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import {
  dragOnScore,
  scoreArea,
  startAnnotating,
  tapScore,
  waitForMarks,
} from './marks-helpers';
import { openTrackMenu, waitForTrack } from './page-helpers';
import { runScenario } from './scenario-runner';

const SCORE_URL = 'https://mock-scores.test/arrangement.musicxml';
const TRACK_NAME = 'Tenor Part';
const WAIT_MS = 20_000;
const SHORT_SCORE_BARS = 12;
const STROKE_SELECTOR = '[data-marks-layer] path[stroke-linecap="round"]';
const link = (label: string) =>
  buildMockPdfSheetMusic(label, SCORE_URL, { format: 'musicxml' });

const kindsOf = (marks: readonly SheetMusicMark[]) =>
  marks.map(({ kind }) => kind).join();
const partOf = (mark: SheetMusicMark | undefined) =>
  mark?.anchor.kind === 'staff' ? mark.anchor.partId : undefined;

/** The arrangement's first bars: few enough to be drawn in one piece. */
const buildShortScore = () =>
  readFixtureBytes(CHOIR_MUSICXML_FILE)
    .toString('utf8')
    .replace(/<part id=[\s\S]*?<\/part>/g, (part) => {
      const bars = part.split('</measure>');

      return `${bars.slice(0, SHORT_SCORE_BARS).join('</measure>')}</measure></part>`;
    });

const runArrangement = () =>
  runScenario({
    library: {
      playlists: [],
      sheetMusic: [buildMockSavedSheetMusic(link('Library score'))],
      sources: [
        buildMockSource(TRACK_NAME, { sheetMusic: [link('My score')] }),
      ],
    },
    steps: async ({ page, pass, shot }) => {
      const press = (label: string) =>
        page.getByLabel(label, { exact: true }).last().click();
      const pressText = (text: string) =>
        page.getByText(text, { exact: true }).last().click();

      await waitForTrack(page, TRACK_NAME);
      await openTrackMenu(page, TRACK_NAME);
      await pressText('Sheet music');
      await pressText('View');
      await page.getByLabel('Annotate', { exact: true }).waitFor({
        timeout: WAIT_MS,
      });
      await page.waitForTimeout(1000);
      await shot('1-reading');

      await startAnnotating(page);
      await press('Pen');
      await dragOnScore(page, [120, 60], [230, 90]);
      const [pen] = await waitForMarks(
        page,
        (marks) => kindsOf(marks) === 'pen',
        'the pen stroke was not stored',
      );
      assert.ok(pen && partOf(pen), 'the stroke is not on a part’s staff');

      await press('Highlighter');
      await page.getByLabel('Choose any color').fill('#00c2ff');
      await dragOnScore(page, [60, 150], [280, 150]);
      const [, highlight] = await waitForMarks(
        page,
        (marks) => kindsOf(marks) === 'pen,highlight',
        'the highlight was not stored',
      );
      assert.equal(highlight?.color, '#00c2ff');
      await shot('2-drawn');
      pass('The pen and the highlighter draw, in a picked color');

      await press('Text');
      await tapScore(page, [150, 40]);
      await page.getByLabel('Text', { exact: true }).last().fill('breathe');
      await pressText('Add');
      await scoreArea(page).getByText('breathe').waitFor({ timeout: WAIT_MS });
      const written = await waitForMarks(
        page,
        (marks) => kindsOf(marks) === 'pen,highlight,text',
        'the text was not stored',
      );
      await shot('3-text-selected');

      // It is selected, so it can be dragged to a staff further down.
      await dragOnScore(page, [165, 36], [165, 236]);
      const moved = await waitForMarks(
        page,
        (marks) => partOf(marks[2]) !== partOf(written[2]),
        'the text did not go to another staff',
      );
      await press('Undo');
      await waitForMarks(
        page,
        (marks) => partOf(marks[2]) === partOf(written[2]),
        'Undo did not bring the text back',
      );
      await press('Redo');
      await waitForMarks(
        page,
        (marks) => partOf(marks[2]) === partOf(moved[2]),
        'Redo did not move the text again',
      );
      await press('Green');
      await waitForMarks(
        page,
        (marks) => marks[2]?.color === '#1e8e3e',
        'the selected text did not change color',
      );
      await shot('4-moved');
      pass('A text is added, moved to another staff, recolored and undone');

      await press('Comment');
      await tapScore(page, [300, 120]);
      await page
        .getByLabel('Comment', { exact: true })
        .last()
        .fill('Tall vowel');
      await pressText('Add');
      await waitForMarks(
        page,
        (marks) => marks.length === 4,
        'the comment was not stored',
      );
      await press('Eraser');
      await dragOnScore(page, [170, 50], [175, 100]);
      await waitForMarks(
        page,
        (marks) => !marks.some(({ id }) => id === pen.id),
        'the eraser left the pen stroke',
      );
      await press('Undo');
      await waitForMarks(
        page,
        (marks) => marks.length === 4,
        'Undo did not bring the stroke back',
      );
      await pressText('Done');
      await page.getByLabel('Comment: Tall vowel').click();
      await page.getByText('Tall vowel', { exact: true }).last().waitFor({
        timeout: WAIT_MS,
      });
      await shot('5-comment');
      await pressText('Done');
      pass('The eraser takes a mark away, and a comment opens while reading');

      await page.getByLabel('Zoom in').click();
      await page.waitForTimeout(800);
      await shot('6-zoomed');
      await page.reload();
      await waitForTrack(page, TRACK_NAME);
      await page.getByLabel('Show Sheet music library view').click();
      await page.getByText('Library score', { exact: true }).first().click();
      await scoreArea(page).getByText('breathe').waitFor({ timeout: WAIT_MS });
      await shot('7-library-copy');
      pass('The library’s copy of the same file shows the same marks');

      await startAnnotating(page);
      await press('More for marks');
      await pressText('Hide marks while reading');
      await pressText('Done');
      await page
        .getByText('Your marks are hidden')
        .waitFor({ timeout: WAIT_MS });
      assert.equal(await scoreArea(page).getByText('breathe').count(), 0);
      await shot('8-hidden');
      await pressText('Show');
      await scoreArea(page).getByText('breathe').waitFor({ timeout: WAIT_MS });
      pass('Marks can be hidden while reading, which the viewer says');
    },
    webFiles: {
      [SCORE_URL]: {
        body: readFixtureBytes(CHOIR_MUSICXML_FILE),
        contentType: 'application/vnd.recordare.musicxml+xml',
      },
    },
  });

const runShortScore = () =>
  runScenario({
    library: {
      playlists: [],
      sheetMusic: [buildMockSavedSheetMusic(link('Short score'))],
      sources: [buildMockSource(TRACK_NAME)],
    },
    steps: async ({ page, pass, shot }) => {
      const strokeBox = async () => {
        await page.locator(STROKE_SELECTOR).waitFor({ timeout: WAIT_MS });

        return page.locator(STROKE_SELECTOR).boundingBox();
      };

      await waitForTrack(page, TRACK_NAME);
      await page.getByLabel('Show Sheet music library view').click();
      await page.getByText('Short score', { exact: true }).first().click();
      await page.getByLabel('Annotate', { exact: true }).waitFor({
        timeout: WAIT_MS,
      });
      await page.waitForTimeout(1000);
      await startAnnotating(page);
      await dragOnScore(page, [120, 60], [230, 90]);
      const [drawn] = await waitForMarks(
        page,
        (marks) => kindsOf(marks) === 'pen',
        'the stroke was not stored',
      );
      const before = await strokeBox();

      await shot('9-short-score');
      pass('A short score shows a mark as it is drawn');

      await page.getByText('Done', { exact: true }).last().click();
      await page.getByLabel('Zoom in').click();
      await page.waitForTimeout(800);
      const zoomed = await strokeBox();

      assert.ok(before && zoomed && zoomed.width > before.width);
      await shot('10-short-zoomed');
      pass('The mark grows with a short score when it is zoomed');

      assert.ok(partOf(drawn), 'the stroke is not on a part’s staff');
      await page.getByText('Beatbox', { exact: true }).last().click();
      await page.waitForTimeout(800);
      assert.ok(await strokeBox());
      await shot('11-short-fewer-parts');
      pass('The mark stays when another part is hidden');

      await page.getByLabel('Close sheet music').click();
      await page
        .getByLabel('Close sheet music')
        .waitFor({ state: 'detached', timeout: WAIT_MS });
      pass('The score closes cleanly');
    },
    webFiles: {
      [SCORE_URL]: {
        body: Buffer.from(buildShortScore(), 'utf8'),
        contentType: 'application/vnd.recordare.musicxml+xml',
      },
    },
  });

void (async () => {
  await runArrangement();
  await runShortScore();
})();
