import { find, map } from 'es-toolkit/compat';

import {
  AGENT_GUIDANCE,
  APP_NAME,
  BROWSER_REQUIREMENTS,
  driveAccessText,
  FEATURES,
  LICENSE,
  LIMITS,
  LONG_DESCRIPTION,
  PAGES,
  PRIVACY_SECTIONS,
  PRIVACY_SUMMARY,
  SHORT_DESCRIPTION,
  SITE_URL,
  SOURCE_URL,
  STEPS,
  type DriveAccess,
  type PageFile,
} from './content';

const bullets = (items: readonly string[]) =>
  map(items, (item) => `- ${item}`).join('\n');

const numbered = (items: readonly string[]) =>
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

/** `llms.txt` (llmstxt.org): the summary line says who can sign in, since many agents read only that. */
export const renderLlmsTxt = (access?: DriveAccess) => `# ${APP_NAME}

> ${SHORT_DESCRIPTION} ${driveAccessText(access).short}

${LONG_DESCRIPTION.join('\n\n')}

${driveAccessText(access).long}

## Pages

${pageLinks}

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

${bullets(AGENT_GUIDANCE)}

## The steps

${steps}

## What it can't do

${bullets(LIMITS)}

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
