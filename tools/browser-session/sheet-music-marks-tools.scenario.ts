// Lines, symbols and several marks at once (sheet-music-marks-more): a hairpin
// drawn from right to left and pulled at one end, a breath mark put down with a
// tap, both boxed, moved, taken back and recolored together, and there again
// after a reload.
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
  startAnnotating,
  tapScore,
  waitForMarks,
} from './marks-helpers';
import { waitForTrack } from './page-helpers';
import { runScenario } from './scenario-runner';

const SCORE_URL = 'https://mock-scores.test/arrangement.musicxml';
const TRACK_NAME = 'Tenor Part';
const SCORE_NAME = 'Library score';
const WAIT_MS = 20_000;
const GREEN = '#1e8e3e';

const startOf = (mark: SheetMusicMark | undefined) =>
  mark && ('points' in mark ? mark.points[0] : mark.at);
const lineOf = (mark: SheetMusicMark | undefined) =>
  mark?.kind === 'line' ? mark : undefined;

void runScenario({
  library: {
    playlists: [],
    sheetMusic: [
      buildMockSavedSheetMusic(
        buildMockPdfSheetMusic(SCORE_NAME, SCORE_URL, { format: 'musicxml' }),
      ),
    ],
    sources: [buildMockSource(TRACK_NAME)],
  },
  steps: async ({ page, pass, shot }) => {
    const press = (label: string) =>
      page.getByLabel(label, { exact: true }).last().click();
    const openScore = async () => {
      await waitForTrack(page, TRACK_NAME);
      await page.getByLabel('Show Sheet music library view').click();
      await page.getByText(SCORE_NAME, { exact: true }).first().click();
      await page.getByLabel('Annotate', { exact: true }).waitFor({
        timeout: WAIT_MS,
      });
      await page.waitForTimeout(1000);
    };

    await openScore();
    await startAnnotating(page);
    await press('Lines and symbols');
    await press('Crescendo hairpin');
    await dragOnScore(page, [260, 60], [120, 70]);
    const [drawn] = await waitForMarks(
      page,
      (marks) => marks.length === 1,
      'the hairpin was not stored',
    );
    const [left, right] = lineOf(drawn)?.points ?? [];

    assert.equal(lineOf(drawn)?.shape, 'crescendo');
    assert.ok(left && right && left[0] < right[0] && left[1] === right[1]);
    await press('Breath mark');
    await tapScore(page, [300, 40]);
    await waitForMarks(
      page,
      (marks) => marks[1]?.kind === 'symbol' && marks[1].symbol === 'breath',
      'the breath mark was not stored',
    );
    await shot('1-hairpin-and-breath');
    pass('A hairpin is level from either side, and a tap puts a breath mark');

    await press('Select');
    await tapScore(page, [190, 60]);
    await shot('2-hairpin-selected');
    await dragOnScore(page, [260, 60], [290, 62]);
    const pulled = await waitForMarks(
      page,
      (marks) => (lineOf(marks[0])?.points[1]?.[0] ?? 0) > right[0],
      'the hairpin’s end did not follow',
    );
    assert.deepEqual(startOf(pulled[0]), left);
    pass('One end of a hairpin is pulled, and the other stays');

    await press('Select');
    await press('Select several');
    await dragOnScore(page, [90, 15], [330, 100]);
    await page.getByLabel('Select several, 2 selected').waitFor({
      timeout: WAIT_MS,
    });
    await shot('3-two-selected');
    await dragOnScore(page, [200, 60], [240, 90]);
    await waitForMarks(
      page,
      (marks) =>
        marks.length === 2 &&
        marks.every(
          (mark, index) =>
            (startOf(mark)?.[0] ?? 0) > (startOf(pulled[index])?.[0] ?? 0),
        ),
      'the two marks did not move together',
    );
    await shot('4-moved');
    await press('Undo');
    await waitForMarks(
      page,
      (marks) => JSON.stringify(marks) === JSON.stringify(pulled),
      'one Undo did not bring both back',
    );
    await press('Green');
    await waitForMarks(
      page,
      (marks) => marks.every(({ color }) => color === GREEN),
      'the two marks did not change color together',
    );
    await shot('5-recolored');
    pass('A box selects two marks, which move, come back and change color');

    await page.reload();
    await openScore();
    await startAnnotating(page);
    await shot('6-reopened');
    await waitForMarks(
      page,
      (marks) => marks.length === 2 && marks[0]?.kind === 'line',
      'the marks were gone after a reload',
    );
    pass('Lines and symbols are there again after a reload');
  },
  webFiles: {
    [SCORE_URL]: {
      body: readFixtureBytes(CHOIR_MUSICXML_FILE),
      contentType: 'application/vnd.recordare.musicxml+xml',
    },
  },
});
