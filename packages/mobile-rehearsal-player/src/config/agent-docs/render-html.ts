import { escape, map } from 'es-toolkit/compat';

import { appTheme } from '../../app/utils/theme';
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
import { pageUrl } from './render-markdown';

const CODE_PATTERN = /`([^`]+)`/g;

/** Text for HTML. Words in backquotes are the controls' own labels; `escape` leaves the backquotes. */
const inline = (text: string) =>
  escape(text).replace(/&#39;/g, "'").replace(CODE_PATTERN, '<b>$1</b>');

const items = (list: readonly string[]) =>
  map(list, (item) => `<li>${inline(item)}</li>`).join('\n');

const link = (href: string, text: string) =>
  `<a href="${href}">${inline(text)}</a>`;

/**
 * The page inside the app's mount point (Decision 3): what a reader that runs no
 * scripts gets, and what a person sees while the app loads. React replaces it.
 */
export const renderDescription = (access?: DriveAccess) =>
  `<main class="agent-docs">
<h1>${inline(APP_NAME)}</h1>
<p class="agent-docs-status agent-docs-loading">Loading the app…</p>
<noscript><p class="agent-docs-status">The app needs JavaScript, which is turned off in this browser.</p></noscript>
${map(LONG_DESCRIPTION, (paragraph) => `<p>${inline(paragraph)}</p>`).join('\n')}
<h2>Who can use it</h2>
<p>${inline(driveAccessText(access).long)}</p>
<h2>What it does</h2>
<ul>
${items(FEATURES)}
</ul>
<h2>How to start</h2>
<ol>
${items(STEPS)}
</ol>
<h2>Privacy</h2>
<p>${inline(PRIVACY_SUMMARY)}</p>
<h2>What it needs</h2>
<p>${inline(BROWSER_REQUIREMENTS)}</p>
<h2>Read more</h2>
<ul class="agent-docs-links">
${map(PAGES, ({ file, title }) => `<li>${link(pageUrl(file), title)}</li>`).join('\n')}
<li>${link(pageUrl('llms.txt'), 'Summary for AI agents (llms.txt)')}</li>
<li>${link(SOURCE_URL, 'Source code on GitHub')}</li>
<li>${link(LICENSE.url, LICENSE.name)}</li>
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
 * The description's styles. The page body does not scroll in this app, so the
 * description does. It fades in after a moment, so a quick start shows no flash
 * of text. Sizes are in rem, so they follow the reader's text size.
 */
const renderStyles = () => {
  const { colors } = appTheme;
  const side = (edge: 'left' | 'right') =>
    `max(1.25rem, env(safe-area-inset-${edge}), calc((100% - 40rem) / 2))`;

  return `
#root > .agent-docs {
  animation: agent-docs-show 200ms ease-out 400ms backwards;
  box-sizing: border-box;
  color: ${colors.textSecondary};
  flex: 1;
  font: 1rem/1.5 system-ui, sans-serif;
  height: 100%;
  min-width: 0;
  overflow-wrap: anywhere;
  overflow-y: auto;
  padding: max(1.5rem, env(safe-area-inset-top)) ${side('right')}
    max(1.5rem, env(safe-area-inset-bottom)) ${side('left')};
}
@keyframes agent-docs-show {
  from {
    opacity: 0;
  }
}
#root > .agent-docs :is(h1, h2, b) {
  color: ${colors.text};
  font-weight: 500;
}
#root > .agent-docs h1 {
  font-size: 1.75rem;
  line-height: 1.2;
  margin: 0;
}
#root > .agent-docs h2 {
  font-size: 1.125rem;
  margin: 1.5rem 0 0.5rem;
}
#root > .agent-docs :is(ul, ol) {
  margin: 0;
  padding-left: 1.5rem;
}
#root > .agent-docs .agent-docs-links {
  list-style: none;
  padding: 0;
}
#root > .agent-docs a {
  align-items: center;
  color: ${colors.accentText};
  display: inline-flex;
  min-height: 44px;
}
#root > .agent-docs .agent-docs-status {
  color: ${colors.textMuted};
}
`;
};

/** The tags added to the page's head. "<" is escaped so no text can close the script element. */
export const renderHead = (access?: DriveAccess) =>
  `<link rel="sitemap" type="application/xml" href="${pageUrl('sitemap.xml')}" />
<link rel="ai-catalog" type="application/json" href="${pageUrl('ai-catalog.json')}" />
<link rel="describedby" type="text/plain" href="${pageUrl('llms.txt')}" />
<link rel="help" type="text/markdown" href="${pageUrl('use.md')}" />
<link rel="privacy-policy" type="text/markdown" href="${pageUrl('privacy.md')}" />
<script type="application/ld+json">
${JSON.stringify(buildStructuredData(access)).replace(/</g, '\\u003c')}
</script>
<style>${renderStyles()}</style>
<noscript><style>.agent-docs-loading { display: none; }</style></noscript>`;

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
