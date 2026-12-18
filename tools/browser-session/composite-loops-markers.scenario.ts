import { buildMockComposite } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';
import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// Composite loops and markers (composite-loops-and-markers 4.3): make a loop
// on a composite from its row menu, play it, add a marker at the playhead
// while it plays, then delete the composite and see its loop go with it.
// Each change is checked on screen and in what the app saved.
const OWNER = 'local-device-user';
const COMPOSITES_KEY = `choirlms:practice:composites:${OWNER}`;
const LOOPS_KEY = `choirlms:practice:loops:${OWNER}`;
const WAIT_MS = 5000;
const TONE_SECONDS = 20;
const ONE_SECOND_MS = 1000;
// The steppers move by a quarter second, so four presses are one second.
const STEP_PRESSES = 4;
const LOOP_NAME = 'Opening';

type StoredComposite = {
  id: string;
  markers?: { name: string; positionMs: number }[];
  name: string;
};
type StoredLoop = {
  endMs: number;
  name: string;
  ownerKind?: string;
  sourceId: string;
  startMs: number;
};

const alto = buildMockSource('Alto Part', {
  durationMs: TONE_SECONDS * ONE_SECOND_MS,
});
const soprano = buildMockSource('Soprano Part', {
  durationMs: TONE_SECONDS * ONE_SECOND_MS,
});
const kyrie = buildMockComposite('Kyrie mix', [
  { source: soprano, mine: true },
  { source: alto },
]);
const tone = buildToneMedia({ seconds: TONE_SECONDS });

void runScenario({
  // Composite audio is prepared into IndexedDB as a Blob, which Playwright's
  // WebKit cannot store (see `composites.scenario.ts`).
  requires: ['chromium', 'firefox'],
  drive: {
    media: { [alto.driveFileId]: tone, [soprano.driveFileId]: tone },
    state: 'authorized',
  },
  library: { composites: [kyrie], playlists: [], sources: [alto, soprano] },
  steps: async ({ page, pass, session, shot }) => {
    const savedLoops = async () =>
      (await session.readStored<StoredLoop[]>(LOOPS_KEY)) ?? [];
    const savedComposites = async () =>
      (await session.readStored<StoredComposite[]>(COMPOSITES_KEY)) ?? [];
    const press = async (label: string, times: number) => {
      for (let count = 0; count < times; count += 1) {
        await page.getByLabel(label).click();
      }
    };
    const openCompositeMenu = async () => {
      await page.getByText('Composites', { exact: true }).first().click();
      await page.getByLabel('Kyrie mix options').first().click();
    };

    await waitForTrack(page, 'Alto Part').catch(() => undefined);

    // Make loop from the composite's row: the editor opens on its length.
    await openCompositeMenu();
    await page.getByText('Make loop', { exact: true }).last().click();
    await page
      .getByText('NEW LOOP', { exact: false })
      .waitFor({ timeout: WAIT_MS });
    await page.getByText('0:20.0').first().waitFor({ timeout: WAIT_MS });
    await shot('1-composite-loop-editor');
    pass('Make loop on a composite opens the editor over the composite');

    await press('Move loop start later', STEP_PRESSES);
    await press('Move loop end earlier', STEP_PRESSES);
    await page.getByText('0:01.0').first().waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Loop name').fill(LOOP_NAME);
    await page.getByText('Save loop', { exact: true }).click();
    await waitUntil(
      async () =>
        (await savedLoops()).some(
          (loop) =>
            loop.name === LOOP_NAME &&
            loop.ownerKind === 'composite' &&
            loop.sourceId === kyrie.id &&
            loop.startMs === 1000 &&
            loop.endMs === 19_000,
        ),
      `the composite loop was not saved (saved: ${JSON.stringify(await savedLoops())})`,
    );
    pass('Save loop stores a loop that belongs to the composite (1 s to 19 s)');

    // It is in the Loops view and plays.
    await page.getByText('Loops', { exact: true }).first().click();
    await page
      .getByText(LOOP_NAME, { exact: true })
      .first()
      .waitFor({ timeout: WAIT_MS });
    await shot('2-composite-loop-listed');
    await page.getByLabel(`Play ${LOOP_NAME}`).click();
    await page.getByText(/^Playing · /).waitFor({ timeout: WAIT_MS });
    pass("The composite's loop is listed in Loops and plays");

    // Add a marker at the playhead from the playback overflow.
    await page.getByLabel(/^Now playing:/).click();
    await page
      .getByText(/^0:0[2-9]$/)
      .first()
      .waitFor({ timeout: WAIT_MS });
    // `Recordings` is also a library view behind the sheet, so the menu is
    // checked by whether opening it adds that label.
    const recordingsLabels = page.getByText('Recordings', { exact: true });
    const recordingsBeforeMenu = await recordingsLabels.count();
    // `Edit tags` is checked the same way: opening the menu adds one.
    const editTagsLabels = page.getByText('Edit tags', { exact: true });
    const editTagsBeforeMenu = await editTagsLabels.count();
    await page
      .getByRole('button', { exact: true, name: 'More actions' })
      .click();
    const addMarkerHere = page.getByText('Add marker here', { exact: true });
    await addMarkerHere.waitFor({ timeout: WAIT_MS });

    if ((await recordingsLabels.count()) !== recordingsBeforeMenu) {
      throw new Error("the menu offered Recordings on a composite's loop");
    }

    if ((await editTagsLabels.count()) <= editTagsBeforeMenu) {
      throw new Error("the menu did not offer Edit tags on a composite's loop");
    }

    await addMarkerHere.click();
    await page.getByText('Added Marker 1').waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => {
        const marker = (await savedComposites())
          .find(({ id }) => id === kyrie.id)
          ?.markers?.find(({ name }) => name === 'Marker 1');

        return (
          marker !== undefined &&
          marker.positionMs >= 1000 &&
          marker.positionMs <= 19_000
        );
      },
      `the marker was not saved on the composite inside the loop (saved: ${JSON.stringify(await savedComposites())})`,
    );
    await shot('3-composite-marker-added');
    pass('Add marker here saves a marker on the composite at the playhead');

    // Deleting the composite takes its loop with it.
    await page.getByLabel('Dismiss playback').click();
    await openCompositeMenu();
    await page.getByText('Delete composite', { exact: true }).last().click();
    await page.getByText('Delete composite', { exact: true }).last().click();
    await waitUntil(
      async () =>
        (await savedComposites()).length === 0 &&
        !(await savedLoops()).some(({ sourceId }) => sourceId === kyrie.id),
      `the composite or its loop is still saved (loops: ${JSON.stringify(await savedLoops())})`,
    );
    await page.getByText('Loops', { exact: true }).first().click();
    // A hidden copy of the title can stay mounted out of sight, so this checks
    // that no visible Opening is left.
    await waitUntil(
      async () =>
        (await page
          .getByText(LOOP_NAME, { exact: true })
          .filter({ visible: true })
          .count()) === 0,
      'the deleted composite loop still shows in Loops',
    );
    await shot('4-composite-deleted');
    pass('Deleting the composite removes its loop too');
  },
});
