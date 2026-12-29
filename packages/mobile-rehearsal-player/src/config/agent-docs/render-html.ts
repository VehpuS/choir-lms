import { map } from 'es-toolkit/compat';

import {
  APP_NAME,
  BROWSER_REQUIREMENTS,
  driveAccessText,
  FEATURES,
  LICENSE,
  LONG_DESCRIPTION,
  PAGES,
  PRIVACY_SUMMARY,
  SHORT_DESCRIPTION,
  SITE_URL,
  SOURCE_URL,
  STEPS,
  type DriveAccess,
} from './content';
import { inlineHtml, linkHtml } from './inline-html';
import { pageUrl } from './render-markdown';
import { renderDescriptionStyles } from './render-styles';

const items = (list: readonly string[]) =>
  map(list, (item) => `<li>${inlineHtml(item)}</li>`).join('\n');

/** People get the privacy page as a page; the other files are plain text. */
const personalAddress = (file: string) =>
  pageUrl(file === 'privacy.md' ? 'privacy.html' : file);

/**
 * The page inside the app's mount point (Decision 3): what a reader that runs no
 * scripts gets, and what a person sees while the app loads. It opens on the icon,
 * the name and one line; the rest is below. React replaces it.
 */
export const renderDescription = (access?: DriveAccess) =>
  `<main class="agent-docs">
<header class="agent-docs-start">
<img src="icons/apple-touch-icon.png" alt="" width="72" height="72" />
<h1>${inlineHtml(APP_NAME)}</h1>
<p>${inlineHtml(SHORT_DESCRIPTION)}</p>
<p class="agent-docs-status agent-docs-loading">Loading the app…</p>
<noscript><p class="agent-docs-status">The app needs JavaScript, which is turned off in this browser.</p></noscript>
</header>
<h2>About the app</h2>
${map(LONG_DESCRIPTION, (paragraph) => `<p>${inlineHtml(paragraph)}</p>`).join('\n')}
<h2>Who can use it</h2>
<p>${inlineHtml(driveAccessText(access).long)}</p>
<h2>What it does</h2>
<ul>
${items(FEATURES)}
</ul>
<h2>How to start</h2>
<ol>
${items(STEPS)}
</ol>
<h2>Privacy</h2>
<p>${inlineHtml(PRIVACY_SUMMARY)}</p>
<h2>What it needs</h2>
<p>${inlineHtml(BROWSER_REQUIREMENTS)}</p>
<h2>Read more</h2>
<ul class="agent-docs-links">
${map(PAGES, ({ file, title }) => `<li>${linkHtml(personalAddress(file), title)}</li>`).join('\n')}
<li>${linkHtml(pageUrl('llms.txt'), 'Summary for AI agents (llms.txt)')}</li>
<li>${linkHtml(SOURCE_URL, 'Source code on GitHub')}</li>
<li>${linkHtml(LICENSE.url, LICENSE.name)}</li>
</ul>
</main>`;

/** schema.org data for search engines and agents that read it. */
export const buildStructuredData = (access?: DriveAccess) => ({
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: APP_NAME,
  description: `${SHORT_DESCRIPTION} ${driveAccessText(access).short}`,
  url: SITE_URL,
  image: pageUrl('icons/og-image.png'),
  applicationCategory: 'MultimediaApplication',
  operatingSystem: 'Any',
  browserRequirements: BROWSER_REQUIREMENTS,
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  featureList: FEATURES,
  inLanguage: 'en',
  license: LICENSE.url,
  isBasedOn: {
    '@type': 'SoftwareSourceCode',
    codeRepository: SOURCE_URL,
    license: LICENSE.url,
  },
  softwareHelp: { '@type': 'CreativeWork', url: pageUrl('use.md') },
});

/**
 * The tags added to the page's head. "<" is escaped so no text can close the
 * script element. With JavaScript off nothing is loading, so the first screen is
 * shorter and shows that there is more below.
 */
export const renderHead = (access?: DriveAccess) =>
  `<link rel="sitemap" type="application/xml" href="${pageUrl('sitemap.xml')}" />
<link rel="ai-catalog" type="application/json" href="${pageUrl('ai-catalog.json')}" />
<link rel="describedby" type="text/plain" href="${pageUrl('llms.txt')}" />
<link rel="help" type="text/markdown" href="${pageUrl('use.md')}" />
<link rel="privacy-policy" type="text/html" href="${pageUrl('privacy.html')}" />
<script type="application/ld+json">
${JSON.stringify(buildStructuredData(access)).replace(/</g, '\\u003c')}
</script>
<style>${renderDescriptionStyles()}</style>
<noscript><style>.agent-docs-loading { display: none; } .agent-docs-start { min-height: 70%; padding-bottom: 0; }</style></noscript>`;

type Region = 'body' | 'head';

const regionPattern = (region: Region) =>
  new RegExp(
    `(<!-- agent-docs:${region}:start[^>]*-->)[\\s\\S]*?(<!-- agent-docs:${region}:end -->)`,
  );

const replaceRegion = (html: string, region: Region, content: string) => {
  const pattern = regionPattern(region);

  if (!pattern.test(html)) {
    throw new Error(
      `public/index.html has no agent-docs:${region} start and end comments.`,
    );
  }

  return html.replace(
    pattern,
    (_match, start: string, end: string) => `${start}\n${content}\n${end}`,
  );
};

/** Puts the generated parts between their comments in `public/index.html`. */
export const updateIndexHtml = (html: string, access?: DriveAccess) =>
  replaceRegion(
    replaceRegion(html, 'head', renderHead(access)),
    'body',
    renderDescription(access),
  );
