import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { parseLibraryBundle } from '@org/audio-library-models';
import { listLibraryBundles } from '@org/google-drive';
import { cloneDeep, get, unset } from 'es-toolkit/compat';

import { LIBRARY_FILE_ENTRIES, type LibraryFileEntry } from './library-file';
import { LIBRARY_FILE_EXAMPLE } from './library-file-example';

// The page and the parser must agree (openspec/changes/agent-access,
// agent-library-files spec), so these read the example as the app reads a file.
const PAGE = readFileSync(
  join(__dirname, '..', '..', '..', 'public', 'library-file.md'),
  'utf8',
);
const EXAMPLE_PATTERN = /```json\n([\s\S]*?)\n```/;
const FILE_NAME_PATTERN = /such as `([^`]+\.json)`/;

/** What the parser makes of the example without one field. */
const parseWithout = (path: LibraryFileEntry['path'], field: string) => {
  const changed = cloneDeep(LIBRARY_FILE_EXAMPLE) as object;

  assert.ok(unset(changed, [...path, field]));

  const result = parseLibraryBundle(JSON.stringify(changed));

  return result.status === 'refused'
    ? { isRefused: true, lost: 0 }
    : { isRefused: false, lost: result.droppedTotal + result.droppedDetails };
};

describe('library file page', () => {
  it('has an example the app reads with nothing dropped', () => {
    const example = EXAMPLE_PATTERN.exec(PAGE)?.[1] ?? '';
    const result = parseLibraryBundle(example);

    assert.equal(result.status, 'ok');

    if (result.status === 'ok') {
      assert.equal(result.droppedTotal, 0);
      assert.equal(result.droppedDetails, 0);
      assert.deepEqual(JSON.parse(example), LIBRARY_FILE_EXAMPLE);
    }
  });

  it('describes every field the example has, and only those', () => {
    for (const { optional, path, required, title } of LIBRARY_FILE_ENTRIES) {
      const entry =
        path.length > 0
          ? get(LIBRARY_FILE_EXAMPLE, [...path])
          : LIBRARY_FILE_EXAMPLE;

      assert.deepEqual(
        Object.keys(entry as object).sort(),
        [...Object.keys(required), ...Object.keys(optional)].sort(),
        title,
      );
    }
  });

  it('lists as required only what the app cannot do without', () => {
    for (const { path, required, title } of LIBRARY_FILE_ENTRIES) {
      for (const field of Object.keys(required)) {
        const { isRefused, lost } = parseWithout(path, field);

        assert.ok(
          isRefused || lost > 0,
          `${title}: "${field}" is not required`,
        );
      }
    }
  });

  it('lists as optional only what the app can do without', () => {
    for (const { optional, path, title } of LIBRARY_FILE_ENTRIES) {
      for (const field of Object.keys(optional)) {
        const { isRefused, lost } = parseWithout(path, field);

        // Without a whole list, what points into it goes too.
        assert.ok(
          !isRefused && (path.length === 0 || lost === 0),
          `${title}: "${field}" is required`,
        );
      }
    }
  });

  it('gives a name by which the app finds the file in Drive', async () => {
    const name = FILE_NAME_PATTERN.exec(PAGE)?.[1];
    const listed = await listLibraryBundles({
      accessToken: 'token',
      fetch: async () => ({
        json: async () => ({ files: [{ id: 'file', name }] }),
        ok: true,
        status: 200,
        text: async () => '',
      }),
    });

    assert.equal(listed.status === 'ok' && listed.bundles[0]?.kind, 'share');
  });
});
