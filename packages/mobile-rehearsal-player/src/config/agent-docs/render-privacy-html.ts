import { map } from 'es-toolkit/compat';

import { appTheme } from '../../app/utils/theme';
import {
  APP_NAME,
  driveAccessText,
  PRIVACY_SECTIONS,
  PRIVACY_SUMMARY,
  SITE_URL,
  type DriveAccess,
} from './content';
import { inlineHtml, linkHtml } from './inline-html';
import { pageUrl } from './render-markdown';
import { renderDocumentStyles } from './render-styles';

/** The page runs no script and loads nothing but its icon. */
const PAGE_POLICY =
  "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'";

/**
 * `privacy.html`: the same words as `privacy.md`, as a page for people, since a
 * browser shows a markdown file as plain text or offers to download it.
 */
export const renderPrivacyHtml = (access?: DriveAccess) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="${PAGE_POLICY}" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>Privacy: ${APP_NAME}</title>
<meta name="description" content="What ${APP_NAME} keeps on your device, and what goes to which service." />
<meta name="theme-color" content="${appTheme.colors.bg}" />
<meta name="color-scheme" content="dark" />
<link rel="canonical" href="${pageUrl('privacy.html')}" />
<link rel="alternate" type="text/markdown" href="${pageUrl('privacy.md')}" />
<link rel="icon" href="icons/icon-192.png" />
<!-- Generated from src/config/agent-docs; edit content.ts there, not here. -->
<style>${renderDocumentStyles()}</style>
</head>
<body>
<main>
<h1>Privacy</h1>
<p>${inlineHtml(PRIVACY_SUMMARY)}</p>
<p>${inlineHtml(driveAccessText(access).short)}</p>
${map(
  PRIVACY_SECTIONS,
  ({ items, title }) => `<h2>${inlineHtml(title)}</h2>
<ul>
${map(items, (item) => `<li>${inlineHtml(item)}</li>`).join('\n')}
</ul>`,
).join('\n')}
<nav>${linkHtml(SITE_URL, `Open ${APP_NAME}`)}</nav>
</main>
</body>
</html>
`;
