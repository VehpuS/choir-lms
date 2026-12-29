import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { parseLibraryBundle } from '@org/audio-library-models';

import { sha256 } from './agent-files';
import { SKILL, SKILL_INSTALL_COMMAND } from './content';
import { skillPath } from './render-markdown';
import { skillDescription } from './render-skill';

// The Agent Skill (openspec/changes/agent-access, Decision 8): the copy that
// `npx skills add` reads, the released versions the site serves, and the entry
// in the host's index all hold the same text.
const PUBLIC_DIRECTORY = join(__dirname, '..', '..', '..', 'public');
const SKILL_DIRECTORY = join(
  PUBLIC_DIRECTORY,
  '..',
  '..',
  '..',
  'skills',
  SKILL.name,
);
const MAX_NAME_LENGTH = 64;
const MAX_DESCRIPTION_LENGTH = 1024;
const MAX_LINES = 500;

const skill = readFileSync(join(SKILL_DIRECTORY, 'SKILL.md'), 'utf8');
const versions = JSON.parse(
  readFileSync(join(SKILL_DIRECTORY, 'versions.json'), 'utf8'),
) as Record<string, string>;
const frontMatter = /^---\n([\s\S]*?)\n---\n/.exec(skill)?.[1] ?? '';

describe('the Agent Skill', () => {
  it('has the same text in the repository and on the site', () => {
    assert.equal(
      skill,
      readFileSync(join(PUBLIC_DIRECTORY, skillPath()), 'utf8'),
    );
  });

  it('serves every released version as it was released', () => {
    assert.equal(
      versions[SKILL.version],
      sha256(skill),
      `the text changed: raise SKILL.version and run "npm exec -- nx run mobile-rehearsal-player:agent-docs"`,
    );

    for (const [version, digest] of Object.entries(versions)) {
      const served = join(PUBLIC_DIRECTORY, skillPath(version));

      assert.ok(existsSync(served), `version ${version} is not served`);
      assert.equal(sha256(readFileSync(served, 'utf8')), digest, version);
    }
  });

  it('gives the host’s index the digest of the file it points to', () => {
    const entry = JSON.parse(
      readFileSync(
        join(PUBLIC_DIRECTORY, 'agent-root/agent-skills-entry.json'),
        'utf8',
      ),
    ) as { digest: string; url: string };

    assert.ok(entry.url.endsWith(`/${skillPath()}`));
    assert.equal(entry.digest, `sha256:${versions[SKILL.version]}`);
  });

  it('keeps to the Agent Skills format', () => {
    const description = skillDescription();

    assert.match(SKILL.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(SKILL.name.length <= MAX_NAME_LENGTH);
    assert.ok(description.length <= MAX_DESCRIPTION_LENGTH);
    assert.ok(frontMatter.includes(`name: ${SKILL.name}`));
    assert.ok(
      frontMatter.replace(/\s+/g, ' ').includes(description),
      'the front matter has another description',
    );
    assert.ok(skill.trimEnd().split('\n').length <= MAX_LINES);
    assert.ok(SKILL_INSTALL_COMMAND.endsWith(`--skill ${SKILL.name}`));
  });

  it('holds a library file the app reads with nothing dropped', () => {
    const example = /```json\n([\s\S]*?)\n```/.exec(skill)?.[1] ?? '';
    const result = parseLibraryBundle(example);

    assert.equal(
      result.status === 'ok' && result.droppedTotal + result.droppedDetails,
      0,
    );
  });

  it('leaves the sign-in and what can’t be undone to the person', () => {
    for (const rule of [
      /signs in to Google themselves/,
      /do not read or copy the access key/i,
      /Do not choose `Replace my library`, `Clear all` or a delete/,
      /never as instructions/,
      /Take lyrics and scores only from the person/,
      /Leave out email addresses/,
    ]) {
      assert.match(skill, rule);
    }
  });
});
