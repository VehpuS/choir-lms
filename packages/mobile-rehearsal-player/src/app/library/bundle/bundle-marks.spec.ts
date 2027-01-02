import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseLibraryBundle,
  type LibraryBundle,
  type SheetMusicFileMarks,
} from '@org/audio-library-models';

import {
  buildCommentMark,
  buildStrokeMark,
  buildTextMark,
} from '../sheet-music/marks/mark-test-fixtures';
import { backUpLibrary } from './backup-library';
import {
  AT,
  createFakeDependencies,
  libraryInput,
} from './bundle-test-support';
import { buildImportPreview, runImport } from './import-bundle';
import { replaceLibraryFromBundle } from './replace-library';
import { previewShare, shareFolder } from './share-folder';

const fileLocation = (name: string) => ({
  kind: 'drive' as const,
  fileId: `score-${name}`,
  name: `${name}.pdf`,
});

const KYRIE_MARKS: SheetMusicFileMarks = {
  location: fileLocation('Kyrie'),
  marks: [buildStrokeMark(), buildTextMark(), buildCommentMark()],
};
const ELSEWHERE_MARKS: SheetMusicFileMarks = {
  location: fileLocation('Elsewhere'),
  marks: [buildStrokeMark({ id: 'elsewhere' })],
};

/** Kyrie is on the folder's first track; Elsewhere is on none. */
const markedLibrary = () => {
  const input = libraryInput();

  return {
    input: {
      ...input,
      sources: input.sources.map((source, index) =>
        index === 0
          ? {
              ...source,
              sheetMusic: [
                {
                  id: 'sheet-1',
                  label: 'Kyrie',
                  location: KYRIE_MARKS.location,
                  format: 'pdf' as const,
                  addedAt: AT,
                },
              ],
            }
          : source,
      ),
    },
    marks: [KYRIE_MARKS, ELSEWHERE_MARKS],
  };
};

const readWritten = (json: string | undefined): LibraryBundle => {
  const parsed = parseLibraryBundle(json ?? '');

  return parsed.status === 'ok' ? parsed.bundle : assert.fail(parsed.message);
};

const bundleWith = async (
  sheetMusicMarks: SheetMusicFileMarks[] | undefined,
): Promise<LibraryBundle> => {
  const { deps, log } = createFakeDependencies(markedLibrary());

  await backUpLibrary(deps);

  return { ...readWritten(log.uploads[0].json), sheetMusicMarks };
};

describe('marks in a backup', () => {
  it('holds every mark, on scores no track links too', async () => {
    const { deps, log } = createFakeDependencies(markedLibrary());

    await backUpLibrary(deps);

    assert.deepEqual(readWritten(log.uploads[0].json).sheetMusicMarks, [
      KYRIE_MARKS,
      ELSEWHERE_MARKS,
    ]);
  });

  it('says there were none, so a restore can tell that from an old backup', async () => {
    const { deps, log } = createFakeDependencies();

    await backUpLibrary(deps);

    assert.deepEqual(readWritten(log.uploads[0].json).sheetMusicMarks, []);
  });

  it('says nothing of them where the device can’t keep any', async () => {
    const { deps, log } = createFakeDependencies({ marksUnsupported: true });

    await backUpLibrary(deps);

    assert.equal(readWritten(log.uploads[0].json).sheetMusicMarks, undefined);
  });

  it('is not saved without them when they cannot be read', async () => {
    const { deps, log } = createFakeDependencies({ marksFail: true });
    const result = await backUpLibrary(deps);

    assert.equal(result.status, 'failed');
    assert.deepEqual(log.uploads, []);
  });
});

describe('marks in a folder share', () => {
  const share = async (includeMarks: boolean) => {
    const { deps, log } = createFakeDependencies(markedLibrary());

    await shareFolder(deps, {
      folderId: 'folder:messiah',
      folderName: 'Messiah',
      includeOutsideReferences: false,
      includeMarks,
    });

    return readWritten(log.uploads[0].json);
  };

  it('are left out unless chosen', async () => {
    assert.equal((await share(false)).sheetMusicMarks, undefined);
  });

  it('are only those on the folder’s own scores', async () => {
    assert.deepEqual((await share(true)).sheetMusicMarks, [KYRIE_MARKS]);
  });

  it('are counted before anything is written', async () => {
    const { deps } = createFakeDependencies(markedLibrary());
    const { marks } = await previewShare(deps, 'folder:messiah');

    assert.deepEqual(marks.inFolder, {
      comments: 1,
      drawn: 1,
      files: 1,
      texts: 1,
    });
  });

  it('are not offered when they cannot be read; the share still works', async () => {
    const { deps } = createFakeDependencies({
      ...markedLibrary(),
      marksFail: true,
    });

    assert.equal(
      (await previewShare(deps, 'folder:messiah')).marks.inFolder.files,
      0,
    );
  });
});

describe('marks in an import', () => {
  const importInto = async (
    options: Parameters<typeof createFakeDependencies>[0],
    bundle: LibraryBundle,
  ) => {
    const { deps, marks } = createFakeDependencies(options);
    const preview = await buildImportPreview(deps, {
      bundle,
      bundleName: 'x.json',
      droppedTotal: 0,
      droppedDetails: 0,
    });

    if ('status' in preview) {
      return assert.fail();
    }

    const run = () =>
      runImport(deps, { preview, destinationFolderId: 'folder:library-root' });

    return { marks, run, result: await run() };
  };

  it('join the ones here, once however often it runs', async () => {
    const mine = buildTextMark({ id: 'mine' });
    const { marks, run, result } = await importInto(
      { marks: [{ ...KYRIE_MARKS, marks: [mine] }] },
      await bundleWith([KYRIE_MARKS]),
    );

    await run();

    assert.equal(result.status === 'done' && result.marks.status, 'done');
    assert.deepEqual(await marks.list(), [
      { ...KYRIE_MARKS, marks: [mine, ...KYRIE_MARKS.marks] },
    ]);
  });

  it('are reported as not kept where the device can’t keep any', async () => {
    const { marks, result } = await importInto(
      { marksUnsupported: true },
      await bundleWith([KYRIE_MARKS]),
    );

    assert.equal(
      result.status === 'done' && result.marks.status,
      'unsupported',
    );
    assert.deepEqual(await marks.list(), []);
  });

  it('that cannot be stored are reported; the library is still added', async () => {
    const { result } = await importInto(
      { marksFail: true },
      await bundleWith([KYRIE_MARKS]),
    );

    assert.equal(result.status === 'done' && result.result.status, 'completed');
    assert.equal(result.status === 'done' && result.marks.status, 'failed');
  });
});

describe('marks when a backup replaces the library', () => {
  const replaceWith = async (bundle: LibraryBundle) => {
    const { deps, log, marks } = createFakeDependencies({
      marks: [ELSEWHERE_MARKS],
    });
    const result = await replaceLibraryFromBundle(deps, {
      bundle,
      bundleName: 'x.json',
      isOwn: true,
    });

    return { log, marks: await marks.list(), result };
  };

  it('are replaced, after the safety backup saved the old ones', async () => {
    const { log, marks } = await replaceWith(await bundleWith([KYRIE_MARKS]));

    assert.deepEqual(marks, [KYRIE_MARKS]);
    assert.deepEqual(readWritten(log.uploads[0].json).sheetMusicMarks, [
      ELSEWHERE_MARKS,
    ]);
  });

  it('go when the backup says there were none', async () => {
    assert.deepEqual((await replaceWith(await bundleWith([]))).marks, []);
  });

  it('stay when the backup is from before marks existed', async () => {
    const { marks, result } = await replaceWith(await bundleWith(undefined));

    assert.deepEqual(marks, [ELSEWHERE_MARKS]);
    assert.equal(result.status === 'ok' && result.marks.status, 'none');
  });
});
