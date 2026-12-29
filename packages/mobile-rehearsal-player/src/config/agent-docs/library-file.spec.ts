import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { parseLibraryBundle } from '@org/audio-library-models';
import { listLibraryBundles } from '@org/google-drive';
import { cloneDeep, get, set, unset } from 'es-toolkit/compat';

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

/** What the parser makes of a file that it has to read with nothing dropped. */
const parseOk = (file: object) => {
  const result = parseLibraryBundle(JSON.stringify(file));

  assert.ok(result.status === 'ok');
  assert.equal(result.droppedTotal + result.droppedDetails, 0);

  return result.bundle;
};

/** The paths of the values in `written` that `read` doesn't have, such as `loops.0.name`. */
const findLostValues = (
  written: unknown,
  read: unknown,
  path = '',
): string[] => {
  if (typeof written !== 'object' || written === null) {
    return written === read ? [] : [path];
  }

  return Object.entries(written).flatMap(([key, value]) =>
    findLostValues(
      value,
      (read as Record<string, unknown> | undefined)?.[key],
      path ? `${path}.${key}` : key,
    ),
  );
};

/** The values a field's description gives in backquotes. */
const quotedIn = (path: LibraryFileEntry['path'], field: string) => {
  const entry = LIBRARY_FILE_ENTRIES.find(
    (candidate) => candidate.path.join() === path.join(),
  );

  return Array.from(
    (entry?.required[field] ?? '').matchAll(/`([^`]+)`/g),
    ([, value]) => value,
  );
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

  // A field the app doesn't know is ignored, not dropped, so a renamed one
  // shows only here: every value in the example has to arrive.
  it('has an example of which the app keeps every value', () => {
    assert.deepEqual(
      findLostValues(LIBRARY_FILE_EXAMPLE, parseOk(LIBRARY_FILE_EXAMPLE)),
      [],
    );
  });

  it('gives only choices the app takes, beyond those in the example', () => {
    const score = ['sources', 0, 'sheetMusic', 0];
    const formats = quotedIn(score, 'format');
    const choices: [(number | string)[], unknown][] = [
      ...formats.map((format): [(number | string)[], unknown] => [
        [...score, 'format'],
        format,
      ]),
      [
        [...score, 'location'],
        { kind: 'drive', fileId: 'DRIVE_FILE_ID', name: 'Score.pdf' },
      ],
      [['sources', 0, 'intro', 'leadIn'], { kind: 'silent', seconds: 2 }],
      [
        ['sources', 0, 'intro', 'leadIn'],
        { kind: 'count', unit: 'beats', length: 3 },
      ],
      [['loops', 0, 'intro'], { leadIn: { kind: 'silent', seconds: 2 } }],
    ];

    assert.ok(formats.length > 1);

    for (const [path, value] of choices) {
      const changed = set(
        cloneDeep(LIBRARY_FILE_EXAMPLE) as object,
        path,
        value,
      );

      assert.deepEqual(findLostValues(changed, parseOk(changed)), []);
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

  it('says of an entry only what it can take as well', () => {
    const [drive] = LIBRARY_FILE_EXAMPLE.sources;

    for (const { alsoTakes = [], intro, path, title } of LIBRARY_FILE_ENTRIES) {
      const changed = cloneDeep(LIBRARY_FILE_EXAMPLE) as object;
      const entry = get(changed, [...path]) as Record<string, unknown>;

      for (const field of alsoTakes) {
        entry[field] = drive[field as keyof typeof drive];
        assert.ok(intro.includes(`\`${field}\``), `${title} omits "${field}"`);
      }

      const result = parseLibraryBundle(JSON.stringify(changed));

      assert.equal(
        result.status === 'ok' && result.droppedTotal + result.droppedDetails,
        0,
        title,
      );

      if (result.status === 'ok' && alsoTakes.length > 0) {
        const kept = Object.keys(get(result.bundle, [...path]) as object);

        assert.deepEqual(
          alsoTakes.filter((field) => !kept.includes(field)),
          [],
          title,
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
