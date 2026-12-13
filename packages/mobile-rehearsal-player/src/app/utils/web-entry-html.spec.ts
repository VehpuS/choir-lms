import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { appTheme } from './theme';

// The web entry page cannot import the theme, so it repeats the background
// colour; this keeps the copy in step and pins the viewport settings the
// landscape layout relies on (issue #46).
const publicDirectory = join(__dirname, '..', '..', '..', 'public');
const html = readFileSync(join(publicDirectory, 'index.html'), 'utf8');
const PAGES_SITE = 'https://vehpus.github.io/choir-lms/';

const readMetaProperty = (property: string) =>
  new RegExp(`<meta\\s+property="${property}"\\s+content="([^"]+)"`).exec(
    html,
  )?.[1];

describe('web entry html', () => {
  it('paints the app background on html and body', () => {
    const background = new RegExp(
      `background-color:\\s*${appTheme.colors.bg}\\s*;`,
      'i',
    );

    assert.match(html, background);
  });

  it('lets the page reach the screen edges', () => {
    assert.match(html, /viewport-fit=cover/);
  });

  it('follows the dynamic viewport height', () => {
    assert.match(html, /height:\s*100dvh/);
  });

  it('themes the browser UI with the app background', () => {
    const themeColor = new RegExp(
      `<meta\\s+name="theme-color"\\s+content="${appTheme.colors.bg}"`,
      'i',
    );

    assert.match(html, themeColor);
  });

  it('describes the app and declares the dark scheme', () => {
    assert.match(html, /<meta\s+name="description"\s+content="[^"]+/);
    assert.match(html, /<meta name="color-scheme" content="dark"/);
  });

  it('uses no framework-cased attributes in plain HTML', () => {
    assert.doesNotMatch(html, /httpEquiv/);
  });

  it('gives link previews an absolute image on the Pages site that exists', () => {
    const image = readMetaProperty('og:image') ?? '';

    assert.ok(image.startsWith(PAGES_SITE), `og:image is ${image}`);
    assert.ok(
      existsSync(join(publicDirectory, image.slice(PAGES_SITE.length))),
      `${image} is not in public/`,
    );
    assert.equal(readMetaProperty('og:url'), PAGES_SITE);
    assert.ok(readMetaProperty('og:title'));
    assert.ok(readMetaProperty('og:description'));
    assert.match(
      html,
      /<meta name="twitter:card" content="summary_large_image"/,
    );
  });

  it('keeps the placeholders Expo fills in', () => {
    assert.match(html, /%LANG_ISO_CODE%/);
    assert.match(html, /%WEB_TITLE%/);
  });
});
