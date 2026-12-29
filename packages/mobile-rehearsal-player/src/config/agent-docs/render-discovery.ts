import { map } from 'es-toolkit/compat';

import {
  APP_NAME,
  driveAccessText,
  PAGES,
  SHORT_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
  SKILL,
  TRAINING_CRAWLERS,
  type DriveAccess,
} from './content';
import { pageUrl, skillPath } from './render-markdown';

const { host, pathname } = new URL(SITE_URL);

const APP_QUERIES = [
  'practise my choir part from a Google Drive recording',
  'loop and slow down a section of a rehearsal track',
  'make a playlist of choir practice tracks',
];

const identifier = (kind: string) => `urn:air:${host}:${SITE_NAME}:${kind}`;

const describe = (access?: DriveAccess) =>
  `${SHORT_DESCRIPTION} ${driveAccessText(access).short}`;

/** `sitemap.xml`: the app, its privacy page and its markdown pages. */
export const renderSitemapXml = () => {
  const urls = [
    SITE_URL,
    pageUrl('privacy.html'),
    ...map(PAGES, ({ file }) => pageUrl(file)),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${map(urls, (url) => `  <url><loc>${url}</loc></url>`).join('\n')}
</urlset>
`;
};

/**
 * The site's own catalog, in the form of Agentic Resource Discovery 1.0
 * (checked on 2026-12-28). It lists no sign-in or tool, because there is none
 * an agent could call.
 */
export const buildCatalog = (access?: DriveAccess) => ({
  specVersion: '1.0',
  entries: [
    {
      identifier: identifier('skill'),
      displayName: `${APP_NAME} skill`,
      type: 'application/agent-skills+md',
      url: pageUrl(skillPath()),
      version: SKILL.version,
      description: `How to prepare a choir's practice tracks as a file for ${APP_NAME}, and use the app with someone. ${driveAccessText(access).short}`,
      tags: ['music', 'choir', 'rehearsal', 'playlists'],
      representativeQueries: [
        'make a practice playlist from these choir tracks',
        'turn my rehearsal notes into loops and markers',
        'sort our concert repertoire into folders by song and voice',
      ],
    },
    {
      identifier: identifier('app'),
      displayName: APP_NAME,
      type: 'text/html',
      url: SITE_URL,
      description: describe(access),
      tags: ['music', 'choir', 'rehearsal', 'web-app'],
      representativeQueries: APP_QUERIES,
    },
    {
      identifier: identifier('docs'),
      displayName: `${APP_NAME} for agents`,
      type: 'text/markdown',
      url: pageUrl('agents.md'),
      description: `How an AI agent can help someone use ${APP_NAME}, and what to avoid. ${driveAccessText(access).short}`,
      tags: ['docs', 'agents'],
      representativeQueries: [
        `how can an agent use ${APP_NAME}`,
        `what does ${APP_NAME} need to play audio`,
      ],
    },
  ],
});

/** This site's entry in the catalog at the host's root (Decision 5). */
export const buildRootCatalogEntry = (access?: DriveAccess) => ({
  identifier: identifier('catalog'),
  displayName: `${APP_NAME} catalog`,
  type: 'application/ai-catalog+json',
  url: pageUrl('ai-catalog.json'),
  description: describe(access),
  representativeQueries: APP_QUERIES,
});

/**
 * This site's block of the host's robots.txt, which the host's own repository
 * joins with the other sites' (Decision 5a). Every rule stays under this
 * site's path. A crawler that is named reads only the group that names it.
 */
export const renderRobotsBlock = () => `# begin ${SITE_NAME}
User-agent: *
Allow: ${pathname}

# Not for training AI models. Search and fetching a page for a person are welcome.
${map(TRAINING_CRAWLERS, (crawler) => `User-agent: ${crawler}`).join('\n')}
Disallow: ${pathname}

Sitemap: ${pageUrl('sitemap.xml')}
# end ${SITE_NAME}
`;
