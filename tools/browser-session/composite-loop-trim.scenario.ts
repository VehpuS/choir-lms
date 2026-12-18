import {
  buildMockComposite,
  buildMockLoop,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';
import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// Trimming composite loops (composite-loops-and-markers 6.4): removing the
// stem that made a composite long cuts its loops at the new end for good. A
// loop that ran past the end ends there; one that started after the end moves
// to the end and keeps its length.
const OWNER = 'local-device-user';
const LOOPS_KEY = `choirlms:practice:loops:${OWNER}`;
const COMPOSITES_KEY = `choirlms:practice:composites:${OWNER}`;
const WAIT_MS = 5000;
const ONE_SECOND_MS = 1000;
const SOPRANO_SECONDS = 20;
const TENOR_SECONDS = 10;
// The tenor comes in at 15 s, so the composite runs 25 s until it is removed.
const TENOR_OFFSET_MS = 15 * ONE_SECOND_MS;
const NEW_END_MS = SOPRANO_SECONDS * ONE_SECOND_MS;

type StoredLoop = {
  endMs: number;
  name: string;
  sourceId: string;
  startMs: number;
};

const soprano = buildMockSource('Soprano Part', {
  durationMs: SOPRANO_SECONDS * ONE_SECOND_MS,
});
// A composite needs two stems left after a removal, or Remove asks to delete it.
const alto = buildMockSource('Alto Part', {
  durationMs: SOPRANO_SECONDS * ONE_SECOND_MS,
});
const tenor = buildMockSource('Tenor Part', {
  durationMs: TENOR_SECONDS * ONE_SECOND_MS,
});
const kyrie = buildMockComposite('Kyrie mix', [
  { source: soprano, mine: true },
  { source: alto },
  { source: tenor, offsetMs: TENOR_OFFSET_MS },
]);
const compositeLoop = (name: string, startMs: number, endMs: number) =>
  buildMockLoop(soprano, name, {
    endMs,
    ownerKind: 'composite',
    sourceId: kyrie.id,
    sourceName: kyrie.name,
    startMs,
  });
const ending = compositeLoop('Ending', 18 * ONE_SECOND_MS, 24 * ONE_SECOND_MS);
const coda = compositeLoop('Coda', 21 * ONE_SECOND_MS, 24 * ONE_SECOND_MS);
const opening = compositeLoop('Opening', 0, 5 * ONE_SECOND_MS);

void runScenario({
  // Composite audio is prepared into IndexedDB as a Blob, which Playwright's
  // WebKit cannot store (see `composites.scenario.ts`).
  requires: ['chromium', 'firefox'],
  drive: {
    media: {
      [soprano.driveFileId]: buildToneMedia({ seconds: SOPRANO_SECONDS }),
      [alto.driveFileId]: buildToneMedia({ seconds: SOPRANO_SECONDS }),
      [tenor.driveFileId]: buildToneMedia({ seconds: TENOR_SECONDS }),
    },
    state: 'authorized',
  },
  library: {
    composites: [kyrie],
    loops: [ending, coda, opening],
    playlists: [],
    sources: [soprano, alto, tenor],
  },
  steps: async ({ page, pass, session, shot }) => {
    const savedRange = async (name: string) => {
      const loop = ((await session.readStored<StoredLoop[]>(LOOPS_KEY)) ?? [])
        .filter(({ sourceId }) => sourceId === kyrie.id)
        .find((item) => item.name === name);

      return loop ? [loop.startMs, loop.endMs] : undefined;
    };

    await waitForTrack(page, 'Soprano Part').catch(() => undefined);

    await page.getByText('Composites', { exact: true }).first().click();
    await page.getByText('Kyrie mix', { exact: true }).first().click();
    await page.getByText(/^Playing · /).waitFor({ timeout: WAIT_MS });
    await page.getByLabel(/^Now playing:/).click();
    await page.getByLabel('Tenor Part options').first().click();
    await shot('1-tenor-stem-options');
    await page.getByText('Remove this stem', { exact: true }).click();

    await waitUntil(
      async () => {
        const [endingRange, codaRange, openingRange] = await Promise.all([
          savedRange('Ending'),
          savedRange('Coda'),
          savedRange('Opening'),
        ]);

        return (
          endingRange?.join() === [18_000, NEW_END_MS].join() &&
          codaRange?.join() === [17_000, NEW_END_MS].join() &&
          openingRange?.join() === [0, 5_000].join()
        );
      },
      `the loops were not trimmed to 0:20 (loops: ${JSON.stringify(
        await session.readStored<StoredLoop[]>(LOOPS_KEY),
      )}; stems: ${JSON.stringify(
        (
          await session.readStored<{ stems: { name: string }[] }[]>(
            COMPOSITES_KEY,
          )
        )?.map(({ stems }) => stems.map(({ name }) => name)),
      )})`,
    );
    pass(
      'Removing the stem that made the composite long cuts its loops at the new end',
    );

    await page.getByLabel('Dismiss playback').click();
    await page.getByText('Loops', { exact: true }).first().click();

    for (const name of ['Ending', 'Coda', 'Opening']) {
      await page
        .getByText(name, { exact: true })
        .filter({ visible: true })
        .first()
        .waitFor({ timeout: WAIT_MS });
    }

    await shot('2-trimmed-loops-listed');
    pass('The trimmed loops stay in Loops');
  },
});
