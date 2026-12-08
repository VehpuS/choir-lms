import { buildMockFolder } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { openTab, visibleText, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// Quick move after adding from Drive (unified-folder-browser 5.1, 5.2): save a
// track from Add, move it with the card's `Move…`, show it with `Open`, then
// save another and move it in two taps, since the picker opens at the folder
// chosen last. Then `Save to…` from a row's menu saves a third track straight
// into a folder (5.3). Checked on screen and in the saved library tree.
const OWNER = 'local-device-user';
const SOURCES_KEY = `choirlms:practice:sources:${OWNER}`;
const TREE_KEY = `choirlms:practice:library-tree:${OWNER}`;
const WAIT_MS = 5000;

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
  fileLinks: { entityId: string; entityKind: string; parentFolderId: string }[];
};

void runScenario({
  drive: {
    files: [
      mp3('file-alto', 'Alto Part.mp3'),
      mp3('file-bass', 'Bass Part.mp3'),
      mp3('file-tenor', 'Tenor Part.mp3'),
    ],
    state: 'authorized',
  },
  library: { folders: [concerts], playlists: [], sources: [] },
  steps: async ({ page, pass, session, shot }) => {
    // The folder a saved Drive file's track sits in, once both are stored.
    const foldersOf = async (driveFileId: string) => {
      const source = (
        (await session.readStored<StoredSource[]>(SOURCES_KEY)) ?? []
      ).find((stored) => stored.driveFileId === driveFileId);
      const tree = await session.readStored<Tree>(TREE_KEY);

      return (tree?.fileLinks ?? [])
        .filter(
          (link) => link.entityKind === 'track' && link.entityId === source?.id,
        )
        .map((link) => link.parentFolderId);
    };
    const folderOf = async (driveFileId: string) =>
      (await foldersOf(driveFileId))[0];
    const save = async (name: string) => {
      await page.getByLabel(`Save ${name} to library`).click();
      await page
        .getByText('Saved to library', { exact: true })
        .waitFor({ timeout: WAIT_MS });
    };

    await openTab(page, 'Add');
    await visibleText(page, 'Bass Part.mp3').waitFor({ timeout: WAIT_MS });

    // Save, then Move… into Concerts.
    await save('Bass Part.mp3');
    await shot('1-saved');
    await page.getByLabel('Move Bass Part.mp3 to another folder').click();
    await page.getByLabel('Open folder Concerts').click();
    await page.getByLabel('Move here, Concerts').click();
    await page
      .getByText('Moved to Concerts', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => (await folderOf('file-bass')) === concerts.id,
      'the moved track is not saved in Concerts',
    );
    await shot('2-moved');
    pass('Move… on the saved card moves the new track into the chosen folder');

    // Open shows that folder in Library Files.
    await page.getByLabel('Open the folder of Bass Part.mp3').click();
    const path = page
      .getByRole('navigation', { name: 'Folder path' })
      .filter({ visible: true })
      .first();

    await path
      .locator('[aria-current="location"]', { hasText: 'Concerts' })
      .waitFor({ timeout: WAIT_MS });
    await visibleText(page, 'Bass Part.mp3').waitFor({ timeout: WAIT_MS });
    await shot('3-opened');
    pass('Open shows the folder the track was moved to in Files');

    // The next save moves in two taps: the picker opens at Concerts.
    await openTab(page, 'Add');
    await save('Alto Part.mp3');
    await page.getByLabel('Move Alto Part.mp3 to another folder').click();
    await page.getByLabel('Move here, Concerts').click();
    await waitUntil(
      async () => (await folderOf('file-alto')) === concerts.id,
      'the second track was not moved to the remembered folder',
    );
    await shot('4-second-move');
    pass('A second quick move opens at the last folder and takes two taps');

    // Save to… from the row menu saves into the folder, and only there.
    await page.getByLabel('Tenor Part.mp3 options').click();
    await page.getByText('Save to…', { exact: true }).click();
    await page.getByLabel('Save here, Concerts').click();
    await page
      .getByText('Saved to Concerts', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => (await foldersOf('file-tenor')).join() === concerts.id,
      'the track saved with Save to… is not only in Concerts',
    );
    await shot('5-saved-to');
    pass('Save to… saves a Drive track straight into the chosen folder');
  },
});
