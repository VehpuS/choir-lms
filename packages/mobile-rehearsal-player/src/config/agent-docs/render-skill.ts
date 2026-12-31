import { map } from 'es-toolkit/compat';

import {
  AGENT_GUIDANCE,
  AGENT_TOOL_LINES,
  AGENT_TOOLS_INTRO,
  APP_NAME,
  driveAccessText,
  LICENSE,
  LIMITS,
  LONG_DESCRIPTION,
  SITE_URL,
  SKILL,
  SKILL_DESCRIPTION,
  SOURCE_URL,
  STEPS,
  type DriveAccess,
} from './content';
import {
  LIBRARY_FILE_ENTRIES,
  LIBRARY_FILE_RULES,
  LIBRARY_FILE_STEPS,
} from './library-file';
import { LIBRARY_FILE_EXAMPLE } from './library-file-example';
import {
  bullets,
  describeEntry,
  numbered,
  pageUrl,
  skillPath,
} from './render-markdown';

/** What an agent asks for before it writes a file, so it has nothing to make up. */
const BEFORE_WRITING: readonly string[] = [
  'The tracks: links to audio files in Google Drive, or to YouTube videos. The person has to be able to open the Drive ones with their own Google account.',
  'The songs, the voices, and how to group and order them in folders and playlists.',
  'The times of the parts to loop or mark, in minutes and seconds. You cannot work these out from a score or a bar number.',
  'Lyrics and links to scores, only if they want them in the library.',
  "If something is missing and the person isn't there to ask, write what you can, leave the rest out, and tell them what it needs.",
];

/** The skill's description as one line, as the skills index lists it. */
export const skillDescription = (access?: DriveAccess) =>
  `${SKILL_DESCRIPTION} ${driveAccessText(access).short}`;

/**
 * `SKILL.md` in the Agent Skills format (agentskills.io). It holds the file
 * format itself, since an installed skill may be read with no web access; the
 * pages it links say more.
 */
export const renderSkillMd = (access?: DriveAccess) => `---
name: ${SKILL.name}
description: >-
  ${skillDescription(access)}
license: ${LICENSE.name.split(' ')[0]}
metadata:
  version: '${SKILL.version}'
  homepage: ${SITE_URL}
  source: ${SOURCE_URL}
---

# ${APP_NAME}

${LONG_DESCRIPTION.join('\n\n')}

${driveAccessText(access).long}

You can help in two ways: write a library file that the person imports, or help them use the app in their own browser. The file is the better way to prepare more than a track or two.

## Ask first

${bullets(BEFORE_WRITING)}

## Write a library file

Name it \`choir-lms-share-<name>.json\`, such as \`choir-lms-share-Spring concert.json\`. It is JSON in UTF-8.

${bullets(LIBRARY_FILE_RULES)}

This example has one of each kind of entry. Replace the ids of the Drive files and the videos with real ones, and leave out what you don't need.

\`\`\`json
${JSON.stringify(LIBRARY_FILE_EXAMPLE, null, 2)}
\`\`\`

${map(LIBRARY_FILE_ENTRIES, describeEntry).join('\n\n')}

### Check it

Before you hand the file over, check that it parses as JSON, that every \`id\` is used once in its list, and that every \`id\` it points to is in the file. Then tell the person what is in it, and what you left out or were not sure of.

## Hand it over

${numbered(LIBRARY_FILE_STEPS)}

## Use the app with the person

${numbered([`Open ${SITE_URL}.`, ...STEPS])}

## Keep to these

${bullets([...AGENT_GUIDANCE, `${AGENT_TOOLS_INTRO} The tools: ${AGENT_TOOL_LINES.join('; ')}.`])}

## What the app can't do

${bullets(LIMITS)}

## More

- [About](${pageUrl('about.md')}), [how to use it](${pageUrl('use.md')}), [for agents](${pageUrl('agents.md')}) and [privacy](${pageUrl('privacy.md')}). [Source code](${SOURCE_URL}) (${LICENSE.name})
`;

/** This site's entry in the skills index at the host's root (discovery draft 0.2.0). */
export const buildSkillsEntry = (digest: string, access?: DriveAccess) => ({
  name: SKILL.name,
  type: 'skill-md',
  description: skillDescription(access),
  url: pageUrl(skillPath()),
  digest: `sha256:${digest}`,
});
