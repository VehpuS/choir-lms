import { find, map } from 'es-toolkit/compat';

import {
  AGENT_GUIDANCE,
  AGENT_TOOL_LINES,
  AGENT_TOOLS_INTRO,
  APP_NAME,
  BROWSER_REQUIREMENTS,
  driveAccessText,
  FEATURES,
  LIBRARY_FILE_GUIDANCE,
  LICENSE,
  LIMITS,
  LONG_DESCRIPTION,
  PAGES,
  PRIVACY_SECTIONS,
  PRIVACY_SUMMARY,
  SHORT_DESCRIPTION,
  SITE_URL,
  SKILL,
  SKILL_INSTALL_COMMAND,
  SOURCE_URL,
  STEPS,
  type DriveAccess,
  type PageFile,
} from './content';
import {
  LIBRARY_FILE_ENTRIES,
  LIBRARY_FILE_RULES,
  LIBRARY_FILE_STEPS,
  type LibraryFileEntry,
} from './library-file';
import { LIBRARY_FILE_EXAMPLE } from './library-file-example';

export const bullets = (items: readonly string[]) =>
  map(items, (item) => `- ${item}`).join('\n');

export const numbered = (items: readonly string[]) =>
  map(items, (item, index) => `${index + 1}. ${item}`).join('\n');

/** The steps start with opening the app, which the page itself doesn't need to say. */
const steps = numbered([`Open ${SITE_URL}.`, ...STEPS]);

const title = (file: PageFile) => find(PAGES, { file })?.title ?? file;

/** A page's address. Links are absolute, so a copy of a file still leads here. */
export const pageUrl = (file: string) => `${SITE_URL}${file}`;

const pageLinks = map(
  PAGES,
  (page) => `- [${page.title}](${pageUrl(page.file)}): ${page.summary}`,
).join('\n');

const sourceLine = `[Source code](${SOURCE_URL}) on GitHub, under the [${LICENSE.name}](${LICENSE.url}).`;

/** Where a version of the skill is served; a released one stays there as it is. */
export const skillPath = (version: string = SKILL.version) =>
  `skills/${SKILL.name}/${version}/SKILL.md`;

/** `llms.txt` (llmstxt.org): the summary line says who can sign in, since many agents read only that. */
export const renderLlmsTxt = (access?: DriveAccess) => `# ${APP_NAME}

> ${SHORT_DESCRIPTION} ${driveAccessText(access).short}

${LONG_DESCRIPTION.join('\n\n')}

${driveAccessText(access).long}

## Pages

${pageLinks}

## Skill

- [${SKILL.name}](${pageUrl(skillPath())}): instructions an assistant can install with \`${SKILL_INSTALL_COMMAND}\`, for writing library files and using the app.

## App

- [${APP_NAME}](${SITE_URL}): the app itself. It needs JavaScript; the pages above describe it in plain text.
- ${sourceLine}
`;

export const renderAboutMd = (access?: DriveAccess) => `# ${title('about.md')}

${LONG_DESCRIPTION.join('\n\n')}

## Who can use it

${driveAccessText(access).long}

## What it does

${bullets(FEATURES)}

## What it can't do

${bullets(LIMITS)}

## Privacy

${PRIVACY_SUMMARY} [More about privacy](${pageUrl('privacy.md')}).

## What it needs

${BROWSER_REQUIREMENTS}

## Source

${sourceLine}
`;

export const renderUseMd = (access?: DriveAccess) => `# ${title('use.md')}

${driveAccessText(access).long}

${steps}

## What it can't do

${bullets(LIMITS)}
`;

export const renderAgentsMd = (access?: DriveAccess) => `# ${title('agents.md')}

${LONG_DESCRIPTION[0]}

## Who can use it

${driveAccessText(access).long}

## Helping someone use it

${bullets([...AGENT_GUIDANCE, LIBRARY_FILE_GUIDANCE])}

## Tools in the page

${AGENT_TOOLS_INTRO}

${bullets(AGENT_TOOL_LINES.map((line) => `${line}.`))}

## The steps

${steps}

## What it can't do

${bullets(LIMITS)}

## Skill

An assistant that reads Agent Skills can install one for this app: \`${SKILL_INSTALL_COMMAND}\`. It is the same text as [this file](${pageUrl(skillPath())}).

## Read more

${pageLinks}
- ${sourceLine}
`;

export const renderPrivacyMd = (
  access?: DriveAccess,
) => `# ${title('privacy.md')}

This page is about ${APP_NAME}, the web app at ${SITE_URL}. ${driveAccessText(access).short}

${PRIVACY_SUMMARY}

${map(PRIVACY_SECTIONS, (section) => `## ${section.title}\n\n${bullets(section.items)}`).join('\n\n')}
`;

const fieldList = (heading: string, fields: LibraryFileEntry['required']) => {
  const names = Object.keys(fields);

  return names.length > 0
    ? `${heading}\n\n${bullets(map(names, (name) => `\`${name}\`: ${fields[name]}`))}`
    : '';
};

/** One kind of entry: what it is, then its fields. */
export const describeEntry = ({
  intro,
  optional,
  required,
  title: entryTitle,
}: LibraryFileEntry) =>
  [
    `### ${entryTitle}`,
    intro,
    fieldList('Required:', required),
    fieldList('Optional:', optional),
  ]
    .filter(Boolean)
    .join('\n\n');

/** `library-file.md`: the file an agent writes for `Import shared library`. */
export const renderLibraryFileMd = (
  access?: DriveAccess,
) => `# ${title('library-file.md')}

A library file holds tracks, loops, mixes, playlists and folders for ${APP_NAME} (${SITE_URL}). An agent can write one for a person, who then imports it. ${driveAccessText(access).long}

## Name and type

- Name: \`choir-lms-share-<name>.json\`, such as \`choir-lms-share-Spring concert.json\`. The app finds the file by the start of its name.
- Type: \`application/json\`, in UTF-8.

## Hand it over

${numbered(LIBRARY_FILE_STEPS)}

## Rules

${bullets(LIBRARY_FILE_RULES)}

## Example

Replace the ids of the Drive files and the videos with real ones, and leave out what you don't need.

\`\`\`json
${JSON.stringify(LIBRARY_FILE_EXAMPLE, null, 2)}
\`\`\`

## Fields

${map(LIBRARY_FILE_ENTRIES, describeEntry).join('\n\n')}
`;
