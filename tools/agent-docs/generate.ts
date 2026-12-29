import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import {
  buildAgentFiles,
  sha256,
} from '../../packages/mobile-rehearsal-player/src/config/agent-docs/agent-files';
import { SKILL } from '../../packages/mobile-rehearsal-player/src/config/agent-docs/content';
import { skillPath } from '../../packages/mobile-rehearsal-player/src/config/agent-docs/render-markdown';

// Writes the files that describe the app to AI agents and crawlers into the web
// app's `public/`, from `src/config/agent-docs/content.ts`:
//   npm exec -- nx run mobile-rehearsal-player:agent-docs
// The files are committed; `agent-files.spec.ts` fails when one is stale. The
// Agent Skill is also written to `skills/`, where `npx skills add` reads it,
// with each released version's SHA-256 in `versions.json`.
const REPOSITORY_ROOT = join(__dirname, '..', '..');
const PUBLIC_DIRECTORY = join(
  REPOSITORY_ROOT,
  'packages/mobile-rehearsal-player/public',
);
const SKILL_DIRECTORY = join(REPOSITORY_ROOT, 'skills', SKILL.name);
const VERSIONS_PATH = join(SKILL_DIRECTORY, 'versions.json');

const write = (path: string, content: string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  console.log(`Wrote ${path.slice(REPOSITORY_ROOT.length + 1)}`);
};

const readVersions = (): Record<string, string> =>
  existsSync(VERSIONS_PATH)
    ? (JSON.parse(readFileSync(VERSIONS_PATH, 'utf8')) as Record<
        string,
        string
      >)
    : {};

const generate = async () => {
  const files = await buildAgentFiles(PUBLIC_DIRECTORY);
  const skill = files[skillPath()];
  const versions = readVersions();
  const released = versions[SKILL.version];

  // Checked before anything is written: agents compare a release with its digest.
  if (released && released !== sha256(skill)) {
    throw new Error(
      `The skill's text changed, but version ${SKILL.version} is released: raise SKILL.version in content.ts.`,
    );
  }

  for (const [file, content] of Object.entries(files)) {
    write(join(PUBLIC_DIRECTORY, file), content);
  }

  write(join(SKILL_DIRECTORY, 'SKILL.md'), skill);
  write(
    VERSIONS_PATH,
    `${JSON.stringify({ ...versions, [SKILL.version]: sha256(skill) }, null, 2)}\n`,
  );
};

void generate();
