import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { buildAgentFiles } from '../../packages/mobile-rehearsal-player/src/config/agent-docs/agent-files';

// Writes the files that describe the app to AI agents and crawlers into the web
// app's `public/`, from `src/config/agent-docs/content.ts`:
//   npm exec -- nx run mobile-rehearsal-player:agent-docs
// The files are committed; `agent-files.spec.ts` fails when one is stale.
const PUBLIC_DIRECTORY = join(
  __dirname,
  '..',
  '..',
  'packages/mobile-rehearsal-player/public',
);

const generate = async () => {
  const files = await buildAgentFiles(PUBLIC_DIRECTORY);

  for (const [file, content] of Object.entries(files)) {
    const path = join(PUBLIC_DIRECTORY, file);

    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    console.log(`Wrote ${file}`);
  }
};

void generate();
