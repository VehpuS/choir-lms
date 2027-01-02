import type { Locator, Page } from 'playwright';

import {
  sheetMusicLocationKey,
  type CommentMark,
  type MarkAnchor,
  type MarkPoint,
  type SheetMusicFileMarks,
  type SheetMusicMark,
} from '@org/audio-library-models';

import { waitUntil } from './page-helpers';

const WAIT_MS = 15_000;

/** Runs `use(db)` on the marks database, as a plain string (see `audio-output-tap.ts`). */
const onMarksDatabase = (use: string) => `(async () => {
  const open = indexedDB.open('choirlms-sheet-music-marks', 1);
  const db = await new Promise((resolve) => {
    open.onupgradeneeded = () => open.result.createObjectStore('file-marks', { keyPath: 'key' });
    open.onsuccess = () => resolve(open.result);
  });
  const result = await new Promise((resolve) => { ${use} });
  db.close();
  return result;
})()`;

const READ_SCRIPT = onMarksDatabase(`
  const request = db.transaction('file-marks').objectStore('file-marks').getAll();
  request.onsuccess = () => resolve(request.result);
`);

/** Every marked file, as the app stored it. */
export const readStoredMarks = (
  page: Page,
): Promise<{ key: string; marks: SheetMusicMark[] }[]> =>
  page.evaluate(READ_SCRIPT);

/** Puts marks on this device, as if they were drawn in an earlier visit. */
export const storeMarks = (page: Page, files: readonly SheetMusicFileMarks[]) =>
  page.evaluate(
    onMarksDatabase(`
      const transaction = db.transaction('file-marks', 'readwrite');
      const records = ${JSON.stringify(
        files.map((file) => ({
          ...file,
          key: sheetMusicLocationKey(file.location),
        })),
      )};
      records.forEach((record) => transaction.objectStore('file-marks').put(record));
      transaction.oncomplete = () => resolve(undefined);
    `),
  );

/** A comment to store; `place` says where it is pinned. */
export const buildComment = (
  id: string,
  text: string,
  place: { anchor: MarkAnchor; at?: MarkPoint },
): CommentMark => ({
  at: [1.5, 0],
  color: '#1f5fd6',
  createdAt: '2027-01-02T00:00:00.000Z',
  id,
  kind: 'comment',
  text,
  ...place,
});

/** Waits until the one marked file has marks that pass `check`. */
export const waitForMarks = async (
  page: Page,
  check: (marks: SheetMusicMark[]) => boolean,
  failure: string,
) => {
  let marks: SheetMusicMark[] = [];

  await waitUntil(async () => {
    marks = (await readStoredMarks(page))[0]?.marks ?? [];

    return check(marks);
  }, failure).catch((error: unknown) => {
    throw new Error(`${(error as Error).message}: ${JSON.stringify(marks)}`);
  });

  return marks;
};

/** The element that scrolls the score, which the marks are drawn in. */
export const scoreArea = (page: Page): Locator =>
  page.locator('[data-marks-layer]').locator('xpath=..');

export const scoreBox = async (page: Page) => {
  const box = await scoreArea(page).boundingBox();

  if (!box) {
    throw new Error('The score has no place on screen');
  }

  return box;
};

export const startAnnotating = async (page: Page) => {
  await page.getByLabel('Annotate', { exact: true }).click();
  await page.getByLabel('Eraser', { exact: true }).waitFor({
    timeout: WAIT_MS,
  });
  // The piano, pitch and toolbar stepping aside resizes the score.
  await page.waitForTimeout(600);
};

/** Drags across the score, in points from its top left corner. */
export const dragOnScore = async (
  page: Page,
  from: readonly [number, number],
  to: readonly [number, number],
) => {
  const box = await scoreBox(page);

  await page.mouse.move(box.x + from[0], box.y + from[1]);
  await page.mouse.down();
  await page.mouse.move(box.x + to[0], box.y + to[1], { steps: 12 });
  await page.mouse.up();
};

export const tapScore = async (
  page: Page,
  [x, y]: readonly [number, number],
) => {
  const box = await scoreBox(page);

  await page.mouse.click(box.x + x, box.y + y);
};
