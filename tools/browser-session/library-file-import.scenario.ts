import { cloneDeep } from 'es-toolkit/compat';

import { LIBRARY_FILE_EXAMPLE } from '../../packages/mobile-rehearsal-player/src/config/agent-docs/library-file-example';
import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// A library file an agent wrote (openspec/changes/agent-access, stage 2): it is
// made only from the example on `library-file.md`, named as the page says, and
// carries none of the app's own properties, so Drive can find it by name alone.
// It is listed, previewed and imported; one unreadable marker is counted.
const OWNER = 'local-device-user';
const WAIT_MS = 5000;
const JSON_MIME_TYPE = 'application/json';
const FILE_ID = 'agent-file';
const FILE_LABEL = 'Spring concert';
const MODIFIED_AT = '2027-01-10T09:00:00.000Z';
const [soprano, alto] = LIBRARY_FILE_EXAMPLE.sources;

const readable = cloneDeep(LIBRARY_FILE_EXAMPLE) as unknown as {
  sources: { markers?: object[] }[];
};

readable.sources[0].markers?.push({ id: 'no-place', name: 'No place' });

const agentFile = {
  id: FILE_ID,
  mimeType: JSON_MIME_TYPE,
  modifiedTime: MODIFIED_AT,
  name: `choir-lms-share-${FILE_LABEL}.json`,
};
const audioFile = (source: { driveFileId: string; name: string }) => ({
  id: source.driveFileId,
  mimeType: 'audio/mpeg',
  name: `${source.name}.mp3`,
});

type Named = { name: string };
type Track = Named & { lyrics?: { text: string }; markers?: Named[] };

void runScenario({
  drive: {
    files: [agentFile, audioFile(soprano), audioFile(alto)],
    media: {
      [FILE_ID]: {
        body: Buffer.from(JSON.stringify(readable), 'utf8'),
        contentType: JSON_MIME_TYPE,
      },
    },
    state: 'authorized',
  },
  library: { playlists: [], sources: [buildMockSource('Tenor Part')] },
  steps: async ({ page, pass, session, shot }) => {
    const stored = async <Item extends Named>(collection: string) =>
      (await session.readStored<Item[]>(
        `choirlms:practice:${collection}:${OWNER}`,
      )) ?? [];
    const names = async (collection: string) =>
      (await stored(collection)).map(({ name }) => name).sort();

    await waitForTrack(page, 'Tenor Part');
    await page
      .getByLabel('Open Drive session menu')
      .filter({ visible: true })
      .click();
    await page.getByText('Import shared library', { exact: true }).click();
    await page
      .getByText(FILE_LABEL, { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('1-listed');
    pass('A file the app did not write is listed by its name');

    await page.getByText(FILE_LABEL, { exact: true }).click();
    await page
      .getByText(
        `From ${LIBRARY_FILE_EXAMPLE.author.name}. Nothing is added until you confirm.`,
      )
      .waitFor({ timeout: WAIT_MS });

    for (const tile of ['3new tracks', '1loops', '1playlists', '1composites']) {
      const [, count, label] = /^(\d+)(.+)$/.exec(tile) ?? [];

      await page
        .getByText(label, { exact: true })
        .locator('..')
        .getByText(count, { exact: true })
        .waitFor({ timeout: WAIT_MS });
    }

    await page
      .getByText('1 detail couldn’t be read and is left out.')
      .waitFor({ timeout: WAIT_MS });
    await shot('2-preview');

    if ((await names('sources')).join() !== 'Tenor Part') {
      throw new Error('the preview added a track before it was confirmed');
    }

    pass(
      'The preview counts what is new and the unreadable marker, and adds nothing yet',
    );

    await page.getByText('Choose where to add it', { exact: true }).click();
    await page
      .getByText('A new folder is created here.', { exact: false })
      .waitFor({ timeout: WAIT_MS });
    await page.getByLabel(/^Add here/).click();
    await page.getByText('Import finished').waitFor({ timeout: WAIT_MS });
    await shot('3-added');

    await waitUntil(
      async () => (await names('sources')).length === 4,
      'the three tracks were not added',
    );

    const track = (await stored<Track>('sources')).find(
      ({ name }) => name === soprano.name,
    );

    if (
      track?.lyrics?.text !== soprano.lyrics.text ||
      track.markers?.map(({ name }) => name).join() !== soprano.markers[0].name
    ) {
      throw new Error('the track lost its lyrics or the marker that is fine');
    }

    if (
      (await names('loops')).join() !== LIBRARY_FILE_EXAMPLE.loops[0].name ||
      (await names('playlists')).join() !==
        LIBRARY_FILE_EXAMPLE.playlists[0].name
    ) {
      throw new Error('the loop or the playlist was not added');
    }

    const tree = await session.readStored<{ folders: Named[] }>(
      `choirlms:practice:library-tree:${OWNER}`,
    );

    if (
      !tree?.folders.some(({ name }) =>
        /^Imported Spring concert \d{4}-\d{2}-\d{2}$/.test(name),
      )
    ) {
      throw new Error('the import did not make a folder named after the file');
    }

    pass(
      'Importing adds the tracks with their lyrics and markers, the loop and the playlist in a new folder',
    );
  },
});
