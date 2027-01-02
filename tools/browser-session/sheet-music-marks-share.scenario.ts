// Marks in a shared folder (sheet-music-marks): left out until the user
// chooses them, and added to the marks of whoever imports the file.
import assert from 'node:assert/strict';

import { parseLibraryBundle } from '@org/audio-library-models';

import {
  buildMockFolder,
  buildMockPdfSheetMusic,
  buildMockSource,
  buildMockTrackCopy,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import {
  buildCommentMark,
  buildStrokeMark,
} from '../../packages/mobile-rehearsal-player/src/app/library/sheet-music/marks/mark-test-fixtures';
import { buildMockBundleFile } from './mock-bundles';
import { storeMarks, waitForMarks } from './marks-helpers';
import { openBackUpAndImport, waitForTrack } from './page-helpers';
import { runScenario } from './scenario-runner';

const WAIT_MS = 10_000;
const TRACK_NAME = 'Soprano Part';
const sheet = buildMockPdfSheetMusic(
  'Kyrie',
  'https://mock-scores.test/kyrie.pdf',
);
const marks = [buildStrokeMark(), buildCommentMark()];
const messiah = buildMockFolder('Messiah');
const soprano = buildMockSource(TRACK_NAME, { sheetMusic: [sheet] });

const runShare = () =>
  runScenario({
    drive: { state: 'authorized', writeAccess: true },
    library: {
      fileLinks: [buildMockTrackCopy(soprano, { folder: messiah })],
      folders: [messiah],
      playlists: [],
      sources: [soprano],
    },
    steps: async ({ page, pass, session, shot }) => {
      const openShare = async () => {
        await page.getByLabel('Messiah options').first().click();
        await page.getByText('Share…', { exact: true }).click();
        await page.getByText('Share “Messiah”').waitFor({ timeout: WAIT_MS });
      };
      const save = async () => {
        await page.getByText('Save to Drive', { exact: true }).click();
        await page.getByText('Ready to share').waitFor({ timeout: WAIT_MS });
        await page.getByText('Done', { exact: true }).last().click();
      };
      /** The marks each share in Drive holds. */
      const sharedMarks = () =>
        session.drive.store
          .list("trashed = false and name contains 'choir-lms-share-Messiah'")
          .map(({ content }) => {
            const parsed = parseLibraryBundle(content?.toString('utf8') ?? '');

            assert.equal(parsed.status, 'ok');

            return parsed.status === 'ok'
              ? parsed.bundle.sheetMusicMarks
              : undefined;
          });

      await page
        .getByLabel('Messiah options')
        .first()
        .waitFor({ timeout: WAIT_MS });
      await storeMarks(page, [{ location: sheet.location, marks }]);

      await openShare();
      await page
        .getByText('Marks on 1 score: 1 drawn, 1 comment.', { exact: false })
        .waitFor({ timeout: WAIT_MS });
      await shot('1-choice');
      await save();
      assert.deepEqual(sharedMarks(), [undefined]);
      pass('A share says which marks there are, and leaves them out');

      await openShare();
      await page
        .getByText('Include my marks on sheet music', { exact: true })
        .click();
      await shot('2-chosen');
      await save();

      const withMarks = sharedMarks().filter((list) => list !== undefined);

      assert.deepEqual(withMarks, [[{ location: sheet.location, marks }]]);
      pass('With the choice on, the file holds the marks');
    },
  });

const runImport = () => {
  const bundle = buildMockBundleFile({
    author: { email: 'dana@example.test', name: 'Dana' },
    fileName: 'choir-lms-share-Messiah 2026-11-01T1000.json',
    library: { playlists: [], sources: [soprano] },
    marks: [{ location: sheet.location, marks }],
    sharedWithMe: true,
  });

  return runScenario({
    drive: {
      files: [bundle.file],
      media: { [bundle.id]: bundle.media },
      state: 'authorized',
      writeAccess: true,
    },
    library: { playlists: [], sources: [buildMockSource('Tenor Part')] },
    steps: async ({ page, pass, shot }) => {
      const mine = buildCommentMark({ id: 'mine', text: 'My own' });

      await waitForTrack(page, 'Tenor Part');
      await storeMarks(page, [{ location: sheet.location, marks: [mine] }]);
      await openBackUpAndImport(page);
      await page.getByText('Import shared library', { exact: true }).click();
      await page.getByText('Messiah', { exact: true }).last().click();
      await page
        .getByText('marked score', { exact: true })
        .waitFor({ timeout: WAIT_MS });
      await shot('3-import-preview');
      await page.getByText('Choose where to add it', { exact: true }).click();
      await page.getByRole('button', { name: 'Add here' }).click();
      await waitForMarks(
        page,
        (stored) =>
          stored.map(({ id }) => id).join() ===
          [mine, ...marks].map(({ id }) => id).join(),
        'the marks were not added to the ones here',
      );
      pass('An import adds the marks to those already on the score');
    },
  });
};

void (async () => {
  await runShare();
  await runImport();
})();
