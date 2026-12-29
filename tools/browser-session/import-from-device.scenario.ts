import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import {
  openBackUpAndImport,
  visibleText,
  waitForTrack,
  waitUntil,
} from './page-helpers';
import { runScenario } from './scenario-runner';
import { YOUTUBE_PLAYER_STUB_FILES } from './youtube-player-stub';

// `From this device` on `Import shared library` (openspec/changes/agent-access,
// stage 2), signed out all along: another JSON file is refused, a file with a
// Drive track says its access was not checked, and a file of YouTube tracks
// and a playlist is added in a new folder and plays. No sign-in is asked for.
const OWNER = 'local-device-user';
const WAIT_MS = 5000;
const AT = '2027-01-10T09:00:00.000Z';
const VIDEO_IDS = ['dQw4w9WgXcQ', 'VIDEO_ID_01', 'VIDEO_ID_02'];

const videos = VIDEO_IDS.map((youtubeVideoId, index) => ({
  id: `video-${index + 1}`,
  name: `Warm-up ${index + 1}`,
  mimeType: 'video/x-youtube',
  youtubeVideoId,
  createdAt: AT,
}));
const youTubeLibrary = {
  formatVersion: 1,
  author: { name: 'Practice helper' },
  scope: { kind: 'folder', name: 'Warm-ups' },
  sources: videos,
  playlists: [
    {
      id: 'playlist',
      name: 'Before rehearsal',
      items: videos.map(({ id, name }, sortIndex) => ({
        id: `item-${id}`,
        kind: 'track',
        sourceId: id,
        sortIndex,
        title: name,
      })),
    },
  ],
};
const driveLibrary = {
  ...youTubeLibrary,
  scope: { kind: 'folder', name: 'From Drive' },
  sources: [
    {
      id: 'drive-track',
      name: 'Alto Part',
      driveFileId: 'drive-alto',
      mimeType: 'audio/mpeg',
      createdAt: AT,
    },
  ],
  playlists: [],
};

type Named = { name: string };

void runScenario({
  drive: { state: 'signed-out' },
  library: { playlists: [], sources: [buildMockSource('Tenor Part')] },
  webFiles: YOUTUBE_PLAYER_STUB_FILES,
  steps: async ({ page, pass, session, shot }) => {
    const names = async (collection: string) =>
      (
        (await session.readStored<Named[]>(
          `choirlms:practice:${collection}:${OWNER}`,
        )) ?? []
      )
        .map(({ name }) => name)
        .sort();
    const chooseFromDevice = async (name: string, content: unknown) => {
      await openBackUpAndImport(page);
      await page.getByText('Import shared library', { exact: true }).click();

      const chooser = page.waitForEvent('filechooser', { timeout: WAIT_MS });

      await page.getByText('From this device', { exact: true }).click();
      await (
        await chooser
      ).setFiles({
        buffer: Buffer.from(JSON.stringify(content), 'utf8'),
        mimeType: 'application/json',
        name,
      });
    };

    await waitForTrack(page, 'Tenor Part');
    await openBackUpAndImport(page);
    await page.getByText('Import shared library', { exact: true }).click();
    await page
      .getByText('Google Drive isn’t connected', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('1-signed-out');
    await page.getByText('Cancel', { exact: true }).last().click();
    pass('Signed out, the sheet offers a file from this device');

    // Some other file: nothing changes.
    await chooseFromDevice('package.json', { name: 'not a library' });
    await page
      .getByText('This file is not a Choir LMS bundle.')
      .waitFor({ timeout: WAIT_MS });
    await page.getByText('Close', { exact: true }).last().click();
    pass('A file that is not a library is refused');

    // A Drive track before connecting: the preview says what it can't know.
    await chooseFromDevice('choir-lms-share-From Drive.json', driveLibrary);
    await page
      .getByText(
        '1 Google Drive file hasn’t been checked. Connect Google Drive to check and play it.',
      )
      .waitFor({ timeout: WAIT_MS });

    if ((await page.getByText('Replace my library').count()) > 0) {
      throw new Error('a file from the device is offered as a replacement');
    }

    await shot('2-drive-track-unchecked');
    await page.getByText('Cancel', { exact: true }).last().click();

    if ((await names('sources')).join() !== 'Tenor Part') {
      throw new Error(
        'a cancelled preview or a refused file changed the library',
      );
    }

    pass(
      'A Drive track is previewed as not checked, and cancelling adds nothing',
    );

    // YouTube tracks and a playlist: added and playable with no account.
    await chooseFromDevice('choir-lms-share-Warm-ups.json', youTubeLibrary);
    await page
      .getByText('From Practice helper. Nothing is added until you confirm.')
      .waitFor({ timeout: WAIT_MS });
    await shot('3-preview');
    await page.getByText('Choose where to add it', { exact: true }).click();
    await page.getByLabel(/^Add here/).click();
    await page.getByText('Import finished').waitFor({ timeout: WAIT_MS });
    await page.getByText('Done', { exact: true }).last().click();
    await waitUntil(
      async () =>
        (await names('sources')).join() ===
          'Tenor Part,Warm-up 1,Warm-up 2,Warm-up 3' &&
        (await names('playlists')).join() === 'Before rehearsal',
      'the YouTube tracks or the playlist were not added',
    );
    pass('YouTube tracks and their playlist are added while signed out');

    await page.getByText('YouTube', { exact: true }).first().click();
    await visibleText(page, 'Warm-up 1').click();
    await page
      .locator('#youtube-player-host')
      .getByText(`YouTube stand-in ${VIDEO_IDS[0]}`)
      .waitFor({ timeout: WAIT_MS * 2 });
    await waitUntil(
      async () =>
        (await page.evaluate<string[]>('window.__ytStub.calls')).includes(
          'playVideo',
        ),
      'an imported YouTube track did not start',
    );
    await shot('4-playing');

    if (session.drive.apiRequests.length > 0) {
      throw new Error('the import asked Drive for something while signed out');
    }

    pass('An imported track plays, and Drive was never asked');
  },
});
