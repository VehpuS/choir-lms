import { buildMockComposite } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';
import {
  buildMockFolder,
  buildMockPlaylist,
  buildMockSource,
  buildMockTrackCopy,
  MOCK_LIBRARY_ROOT_FOLDER_ID,
  type MockLibrary,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// Composites as files (composite-tracks 7.5, follow-up F.5): Files search
// finds a composite, a bulk selection can hold one (a bulk Add to playlist
// saves it with the track), and `Move to folder…` moves the composite into a
// real folder while its stems' tracks stay where they are. Each change is
// checked in what the app saved. Nothing plays, so every browser can run it.
const OWNER = 'local-device-user';
const PLAYLISTS_KEY = `choirlms:practice:playlists:${OWNER}`;
const TREE_KEY = `choirlms:practice:library-tree:${OWNER}`;
const WAIT_MS = 5000;

type StoredPlaylist = {
  items: unknown[];
  name: string;
};
type StoredTree = {
  fileLinks: { entityId: string; parentFolderId: string }[];
};

const alto = buildMockSource('Alto Part');
const soprano = buildMockSource('Soprano Part');
const rehearsal = buildMockFolder('Rehearsal');
const kyrie = buildMockComposite('Kyrie mix', [
  { source: soprano, mine: true },
  { source: alto },
]);
const sundaySet = buildMockPlaylist('Sunday Set');
const library: MockLibrary = {
  composites: [kyrie],
  fileLinks: [
    buildMockTrackCopy(alto),
    buildMockTrackCopy(soprano),
    {
      entityId: kyrie.id,
      entityKind: 'composite',
      id: 'mock-copy-kyrie-mix',
      parentFolderId: MOCK_LIBRARY_ROOT_FOLDER_ID,
    },
  ],
  folders: [rehearsal],
  playlists: [sundaySet],
  sources: [alto, soprano],
};

void runScenario({
  drive: { state: 'authorized' },
  library,
  steps: async ({ page, pass, session, shot }) => {
    const parentOf = async (entityId: string) =>
      (await session.readStored<StoredTree>(TREE_KEY))?.fileLinks.find(
        (link) => link.entityId === entityId,
      )?.parentFolderId;

    await waitForTrack(page, 'Alto Part');
    await page.getByLabel('Kyrie mix options').waitFor({ timeout: WAIT_MS });
    await page
      .getByText(/Composite · 2 stems/)
      .first()
      .waitFor({ timeout: WAIT_MS });
    await shot('1-files');
    pass('Files lists the composite with its badge and stem count');

    // Files search finds the composite by name and leaves the tracks out.
    await page.getByLabel('Search saved library').click();
    await page.getByRole('textbox').first().fill('kyrie');
    await page.getByLabel('Kyrie mix options').waitFor({ timeout: WAIT_MS });
    await page
      .getByLabel('Alto Part options')
      .waitFor({ state: 'detached', timeout: WAIT_MS });
    await shot('2-search');
    pass('Files search finds the composite');

    await page.getByRole('textbox').first().fill('');
    await waitForTrack(page, 'Alto Part');
    await page.getByLabel('Close search').click();

    // A bulk selection can hold a composite; a mixed selection offers no
    // `Make composite…`, and Add to playlist saves the composite and the track.
    await page.getByLabel('Select', { exact: true }).click();
    await page.getByText('Kyrie mix', { exact: true }).first().click();
    await page.getByText('Alto Part', { exact: true }).first().click();
    await page.getByText('2 selected').waitFor({ timeout: WAIT_MS });
    if (await page.getByText('Composite…', { exact: true }).count()) {
      throw new Error('a selection holding a composite offers Make composite');
    }

    await shot('3-bulk-selected');
    await page.getByText('Add to playlist', { exact: true }).first().click();
    await page.getByText('Sunday Set', { exact: true }).last().click();
    await waitUntil(async () => {
      const saved =
        (await session.readStored<StoredPlaylist[]>(PLAYLISTS_KEY)) ?? [];
      const items =
        saved.find(({ name }) => name === 'Sunday Set')?.items ?? [];

      return items.length === 2;
    }, 'the bulk Add to playlist did not save the composite and the track');
    pass('A bulk selection holds a composite, and Add to playlist saves it');

    // Move to folder moves only the composite, into a real folder.
    await page.getByLabel('Kyrie mix options').first().click();
    await page.getByText('Move to folder', { exact: true }).click();
    await page.getByLabel('Open folder Rehearsal').last().click();
    await page.getByLabel('Move here, Rehearsal').waitFor({ timeout: WAIT_MS });
    await shot('4-move-picker');
    await page.getByLabel('Move here, Rehearsal').click();
    await waitUntil(
      async () => (await parentOf(kyrie.id)) === rehearsal.id,
      'the moved composite is not saved in the folder',
    );
    for (const stem of [alto, soprano]) {
      if ((await parentOf(stem.id)) !== MOCK_LIBRARY_ROOT_FOLDER_ID) {
        throw new Error(`${stem.name} moved with the composite`);
      }
    }

    await page.getByLabel('Kyrie mix options').waitFor({ timeout: WAIT_MS });
    await shot('5-moved');
    pass(
      'Move to folder saves the composite in the folder and leaves its stems where they were',
    );
  },
});
