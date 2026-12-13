import { buildMockFolder } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { openTab, visibleText, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// `Move N items…` covers every run of an import (unified-folder-browser F.6):
// one track fails to load, `Retry failed` brings it in, and the move then
// offers both tracks, the first run's and the retry's, and moves them.
const OWNER = 'local-device-user';
const SOURCES_KEY = `choirlms:practice:sources:${OWNER}`;
const TREE_KEY = `choirlms:practice:library-tree:${OWNER}`;
const WAIT_MS = 5000;
// The import reloads each track from Drive; this one fails until released.
const FAILING_FILE_URL = '**/drive/v3/files/file-bass?**';
const SERVER_ERROR = 500;

const mp3 = (id: string, name: string) => ({
  fileExtension: 'mp3',
  id,
  mimeType: 'audio/mpeg',
  modifiedTime: '2026-01-02T00:00:00.000Z',
  name,
  size: '2000000',
});

const concerts = buildMockFolder('Concerts');

type StoredSource = { driveFileId: string; id: string };
type Tree = {
  fileLinks: { entityId: string; parentFolderId: string }[];
};

void runScenario({
  drive: {
    files: [
      mp3('file-alto', 'Alto Part.mp3'),
      mp3('file-bass', 'Bass Part.mp3'),
    ],
    state: 'authorized',
  },
  library: { folders: [concerts], playlists: [], sources: [] },
  steps: async ({ page, pass, session, shot }) => {
    const foldersOf = async (driveFileId: string) => {
      const source = (
        (await session.readStored<StoredSource[]>(SOURCES_KEY)) ?? []
      ).find((stored) => stored.driveFileId === driveFileId);
      const tree = await session.readStored<Tree>(TREE_KEY);

      return (tree?.fileLinks ?? [])
        .filter(({ entityId }) => entityId === source?.id)
        .map(({ parentFolderId }) => parentFolderId);
    };

    await page.route(FAILING_FILE_URL, (route) =>
      route.fulfill({ status: SERVER_ERROR }),
    );
    await openTab(page, 'Add');
    await visibleText(page, 'Bass Part.mp3').waitFor({ timeout: WAIT_MS });
    await page
      .getByLabel('Select', { exact: true })
      .filter({ visible: true })
      .click();
    await visibleText(page, 'Alto Part.mp3').click();
    await visibleText(page, 'Bass Part.mp3').click();
    await page.getByText('2 selected').waitFor({ timeout: WAIT_MS });
    await page.getByText('Continue', { exact: true }).click();
    await page.getByText('Confirm import', { exact: true }).click();

    // The first run brings in Alto only.
    await page.getByText('Retry failed', { exact: true }).waitFor({
      timeout: WAIT_MS,
    });
    await page.getByLabel('Move 1 item…').waitFor({ timeout: WAIT_MS });
    await shot('1-partial');
    pass('A partial import offers to move what it brought in');

    // The retry brings in Bass; the move now covers both runs.
    await page.unroute(FAILING_FILE_URL);
    await page.getByText('Retry failed', { exact: true }).click();
    const moveBoth = page.getByLabel('Move 2 items…');

    await moveBoth.waitFor({ timeout: WAIT_MS });
    await shot('2-retried');
    pass('After Retry failed the move covers the first run and the retry');

    await moveBoth.click();
    await page
      .getByLabel('Open folder Concerts')
      .filter({ visible: true })
      .last()
      .click();
    await page.getByLabel('Move here, Concerts').click();
    await waitUntil(async () => {
      const [alto, bass] = await Promise.all([
        foldersOf('file-alto'),
        foldersOf('file-bass'),
      ]);

      return alto.join() === concerts.id && bass.join() === concerts.id;
    }, 'the tracks from both runs were not moved to Concerts');
    await shot('3-moved');
    pass('Both runs’ tracks move together');
  },
});
