import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import {
  openTrackMenu,
  waitForAnimationsToFinish,
  waitForTrack,
  waitUntil,
} from './page-helpers';
import { runScenario } from './scenario-runner';

// Adding sheet music from Google Drive through the shared item picker: Drive
// folders open, only score files are listed (the note says which), a search
// finds a score by name, picking it adds it to the track, and picking the same
// file again is refused with why.
const OWNER = 'local-device-user';
const SOURCES_KEY = `choirlms:practice:sources:${OWNER}`;
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const TRACK_NAME = 'Soprano Part';
const WAIT_MS = 5000;

type StoredSource = {
  name: string;
  sheetMusic?: { location: { fileId?: string } }[];
};

const soprano = buildMockSource(TRACK_NAME);

void runScenario({
  drive: {
    files: [
      { id: 'folder-scores', mimeType: FOLDER_MIME, name: 'Scores' },
      {
        id: 'file-kyrie',
        mimeType: 'application/pdf',
        name: 'Kyrie.pdf',
        parents: ['folder-scores'],
      },
      {
        id: 'file-notes',
        mimeType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        name: 'Rehearsal notes.docx',
        parents: ['folder-scores'],
      },
    ],
    state: 'authorized',
  },
  library: { playlists: [], sources: [soprano] },
  steps: async ({ page, pass, session, shot }) => {
    const openDrivePicker = async () => {
      const fromDrive = page.getByLabel('From Google Drive');

      if (!(await fromDrive.isVisible())) {
        await page.getByLabel('Add sheet music').click();
      }

      await fromDrive.click();
      await page
        .getByText('Choose from Google Drive', { exact: true })
        .waitFor({ timeout: WAIT_MS });
      await waitForAnimationsToFinish(page);
    };

    await waitForTrack(page, TRACK_NAME);
    await openTrackMenu(page, TRACK_NAME);
    await page.getByText('Sheet music', { exact: true }).last().click();
    await openDrivePicker();

    // A folder lists its scores, not the other files.
    await page.getByLabel('Open folder Scores').click();
    await page.getByText('Kyrie.pdf', { exact: true }).waitFor({
      timeout: WAIT_MS,
    });
    await page
      .getByText('Only PDF, MusicXML, MIDI, and MuseScore files are shown.')
      .waitFor({ timeout: WAIT_MS });

    if (await page.getByText('Rehearsal notes.docx').count()) {
      throw new Error('a file the app cannot read is listed');
    }

    await shot('1-scores-folder');
    pass('A Drive folder lists its score files and says which are shown');

    // Search by name, then pick the score.
    await page.getByLabel('Go to parent folder').first().click();
    const search = page.getByLabel('Search all of Drive');
    await search.fill('kyr');
    await search.press('Enter');
    await page
      .getByText('Results for “kyr” in all of Drive')
      .waitFor({ timeout: WAIT_MS });
    await page.getByText('Kyrie.pdf', { exact: true }).click();
    await waitUntil(async () => {
      const track = (
        (await session.readStored<StoredSource[]>(SOURCES_KEY)) ?? []
      ).find(({ name }) => name === TRACK_NAME);

      return (
        track?.sheetMusic?.some(
          ({ location }) => location.fileId === 'file-kyrie',
        ) ?? false
      );
    }, 'the picked score was not saved with the track');
    // The picker closes after a pick; reopening it mid-close would miss.
    await page
      .getByText('Choose from Google Drive', { exact: true })
      .waitFor({ state: 'detached', timeout: WAIT_MS });
    await shot('2-added');
    pass('Search finds a score by name and picking it adds it to the track');

    // Sheet music belongs to its track, not to Files: no quick move is offered
    // (unified-folder-browser 5.5).
    for (const label of ['Saved to library', 'Move…']) {
      if (await page.getByText(label, { exact: true }).isVisible()) {
        throw new Error(`adding sheet music offered ${label}`);
      }
    }

    if ((await page.getByLabel(/to another folder$/).count()) > 0) {
      throw new Error('adding sheet music offered a move');
    }

    pass('Adding sheet music from Drive offers no Saved card or Move…');

    // The same file again is refused, with why.
    await openDrivePicker();
    await page.getByLabel('Open folder Scores').click();
    await page.getByText('Kyrie.pdf', { exact: true }).click();
    await page.getByText(/^Already added as /).waitFor({ timeout: WAIT_MS });
    await shot('3-refused');
    pass('A score the track already has is refused with why');
  },
});
