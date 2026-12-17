import {
  buildMockFolder,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { buildToneMedia } from './mock-media';
import { openTab, visibleText, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// `Add from this device` (external-music-sources section 2): from a Files
// folder, a file that is not audio is refused, an audio file is uploaded to the
// Drive folder the user picks (in more than one chunk), the Drive file becomes
// a library track filed in the folder Files was showing that plays, and the
// Drive folder is remembered for next time.
const OWNER = 'local-device-user';
const SOURCES_KEY = `choirlms:practice:sources:${OWNER}`;
const TREE_KEY = `choirlms:practice:library-tree:${OWNER}`;
const RECENT_UPLOADS_KEY = 'choirlms.folder-browser.recent.drive-upload-track';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const WAIT_MS = 5000;
// Thirty seconds of WAV (1.3 MB) is over the uploader's 1 MB chunk, so Drive answers
// the first chunk with 308 and the file arrives in two.
const tone = Buffer.from(buildToneMedia({ seconds: 30 }).body);
const AUDIO_BYTES = tone.length;

type StoredSource = {
  driveFileId: string;
  id: string;
  name: string;
  sizeBytes?: number;
};
type Tree = {
  fileLinks: { entityId: string; parentFolderId: string }[];
};

const spring = buildMockFolder('Spring');
const alto = buildMockSource('Alto Part');

void runScenario({
  // The mock Drive answers a chunked upload with 308 Resume Incomplete, a
  // redirect status Playwright's WebKit cannot fulfil.
  requires: ['chromium', 'firefox'],
  drive: {
    files: [
      {
        id: 'folder-choir',
        mimeType: FOLDER_MIME,
        name: 'Choir',
        parents: ['root'],
      },
    ],
    state: 'authorized',
    writeAccess: true,
  },
  library: {
    folders: [spring],
    playlists: [],
    sources: [alto],
  },
  steps: async ({ page, pass, session, shot }) => {
    const chooseFile = async (file: {
      buffer: Buffer;
      mimeType: string;
      name: string;
    }) => {
      const chooser = page.waitForEvent('filechooser', { timeout: WAIT_MS });

      await page
        .getByLabel('Choose file', { exact: true })
        .filter({ visible: true })
        .click();
      await (await chooser).setFiles(file);
    };

    await openTab(page, 'Library');
    await visibleText(page, 'Spring').click();
    await page
      .getByLabel('Create in Spring')
      .filter({ visible: true })
      .first()
      .click();
    await page
      .getByText('Add from this device', { exact: true })
      .filter({ visible: true })
      .last()
      .click();
    await page
      .getByText('Choose an audio file', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    pass('Files offers Add from this device in a folder');

    // A file that is not audio is refused before anything is read or sent.
    await chooseFile({
      buffer: Buffer.from('%PDF-1.4'),
      mimeType: 'application/pdf',
      name: 'Programme.pdf',
    });
    await page
      .getByText(/^Choose an audio file: MP3/)
      .waitFor({ timeout: WAIT_MS });

    if (session.drive.store.list("name = 'Programme.pdf'").length) {
      throw new Error('a refused file reached Drive');
    }

    await shot('1-refused');
    pass('A file that is not audio is refused, and nothing reaches Drive');

    // An audio file: pick the Drive folder, then it uploads and is added.
    await chooseFile({
      buffer: tone,
      mimeType: 'audio/wav',
      name: 'Tenor take.wav',
    });
    await page
      .getByText('Choose a Drive folder', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Open folder Choir').click();
    await page.getByLabel('Save here, Choir').click();
    await page
      .getByText('Added to Spring', { exact: true })
      .waitFor({ timeout: WAIT_MS * 2 });
    await shot('2-added');

    const uploaded = session.drive.store
      .list("name = 'Tenor take.wav'")
      .find(({ parents }) => parents?.includes('folder-choir'));

    if (!uploaded) {
      throw new Error('the audio file was not saved in the Choir Drive folder');
    }

    pass('The audio file is saved in the chosen Drive folder');

    let added: StoredSource | undefined;

    await waitUntil(async () => {
      added = (
        (await session.readStored<StoredSource[]>(SOURCES_KEY)) ?? []
      ).find(({ driveFileId }) => driveFileId === uploaded.id);

      return Boolean(added);
    }, 'the uploaded file was not added to the library');

    if (added?.name !== 'Tenor take' || added.sizeBytes !== AUDIO_BYTES) {
      throw new Error(
        `the new track is ${JSON.stringify(added)}, not "Tenor take" of ${AUDIO_BYTES} bytes`,
      );
    }

    await waitUntil(async () => {
      const tree = await session.readStored<Tree>(TREE_KEY);

      return (tree?.fileLinks ?? []).some(
        ({ entityId, parentFolderId }) =>
          entityId === added?.id && parentFolderId === spring.id,
      );
    }, 'the new track was not filed in Spring');
    pass('The Drive file becomes a track named after it, filed in Spring');

    await page
      .getByLabel('Done', { exact: true })
      .filter({ visible: true })
      .last()
      .click();
    await visibleText(page, 'Tenor take').click();
    await page
      .getByTestId('mini-player')
      .getByText(/^Playing · /)
      .waitFor({ timeout: WAIT_MS * 2 });
    await shot('3-playing');
    pass('The new track shows in the folder and plays from Drive');

    await waitUntil(async () => {
      const recents =
        (await session.readStored<{ path: { id: string }[] }[]>(
          RECENT_UPLOADS_KEY,
        )) ?? [];

      return recents[0]?.path.at(-1)?.id === 'folder-choir';
    }, 'the Drive folder was not remembered');
    pass('The Drive folder is remembered for the next device track');
  },
});
