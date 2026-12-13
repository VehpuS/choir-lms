import {
  buildMockFolder,
  buildMockSource,
  buildMockTrackCopy,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import {
  chooseMenuItem,
  openTab,
  visibleText,
  waitUntil,
} from './page-helpers';
import { runScenario } from './scenario-runner';

// `Show in Add` from a Files search over All files keeps the folder of the
// track that was found, not the folder the search started in. Alto is filed
// in Concerts / Spring; the search runs from the top of Files, and a track
// then saved in Add is filed in Spring.
const OWNER = 'local-device-user';
const SOURCES_KEY = `choirlms:practice:sources:${OWNER}`;
const TREE_KEY = `choirlms:practice:library-tree:${OWNER}`;
const DRIVE_FOLDER_ID = 'drive-folder-choir-parts';
const WAIT_MS = 5000;
const LOOKUP_SETTLE_MS = 500;

const mp3 = (id: string, name: string) => ({
  fileExtension: 'mp3',
  id,
  mimeType: 'audio/mpeg',
  modifiedTime: '2026-01-02T00:00:00.000Z',
  name,
  parents: [DRIVE_FOLDER_ID],
  size: '2000000',
});

const concerts = buildMockFolder('Concerts');
const spring = buildMockFolder('Spring', { parentFolderId: concerts.id });

const savedAlto = buildMockSource('Alto Part.mp3', {
  driveFileId: 'file-alto',
  extension: 'mp3',
});

type StoredSource = { driveFileId: string; id: string };
type Tree = {
  fileLinks: { entityId: string; parentFolderId: string }[];
};

void runScenario({
  drive: {
    files: [
      {
        id: DRIVE_FOLDER_ID,
        mimeType: 'application/vnd.google-apps.folder',
        name: 'Choir Parts',
      },
      mp3('file-alto', 'Alto Part.mp3'),
      mp3('file-tenor', 'Tenor Part.mp3'),
    ],
    state: 'authorized',
  },
  library: {
    fileLinks: [buildMockTrackCopy(savedAlto, { folder: spring })],
    folders: [concerts, spring],
    playlists: [],
    sources: [savedAlto],
  },
  steps: async ({ page, pass, session, shot }) => {
    const isFiledOnlyIn = async (driveFileId: string, folderId: string) => {
      const source = (
        (await session.readStored<StoredSource[]>(SOURCES_KEY)) ?? []
      ).find((stored) => stored.driveFileId === driveFileId);
      const tree = await session.readStored<Tree>(TREE_KEY);
      const folders = (tree?.fileLinks ?? [])
        .filter(({ entityId }) => entityId === source?.id)
        .map(({ parentFolderId }) => parentFolderId);

      return folders.length === 1 && folders[0] === folderId;
    };

    // Files, at the top level: search for Alto across All files.
    await openTab(page, 'Library');
    await visibleText(page, 'Concerts').waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Search saved library').click();
    await page.getByRole('textbox').first().fill('alto');
    await page.getByText(/Scope: This folder/).waitFor({ timeout: WAIT_MS });
    await page
      .getByText(/Scope: This folder/)
      .click()
      .catch(() => undefined);
    await page.getByLabel('Show library filters').click();
    await page.getByText('All files', { exact: true }).click();

    const altoOptions = page
      .getByLabel('Alto Part.mp3 options')
      .filter({ visible: true })
      .first();

    await altoOptions.waitFor({ timeout: WAIT_MS });
    await shot('1-alto-found-in-all-files');

    // Show in Add on the result, then save Tenor from its row.
    await altoOptions.click();
    await chooseMenuItem(page, 'Show in Add');
    await visibleText(page, 'Tenor Part.mp3').waitFor({ timeout: WAIT_MS });
    await page.waitForTimeout(LOOKUP_SETTLE_MS);
    await page.getByLabel('Save Tenor Part.mp3 to library').click();
    await waitUntil(
      () => isFiledOnlyIn('file-tenor', spring.id),
      'the track saved after Show in Add from an All files result was not filed in that result’s folder',
    );
    await shot('2-saved-into-spring');
    pass(
      'Show in Add from an All files search result saves into the folder that track is in',
    );
  },
});
