import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { YOUTUBE_OEMBED_URL } from '../../app/library/youtube/add/youtube-add-model';
import { WEB_CONTENT_SECURITY_POLICY } from '../web-content-security-policy';
import {
  APP_NAME,
  LICENSE,
  PRIVACY_SECTIONS,
  quotedLabels,
  SITE_URL,
} from './content';

// The facts in content.ts that the code also holds (openspec/changes/agent-access,
// Decision 2): a rename or a new outside service fails here until the text follows.
const PROJECT_DIRECTORY = join(__dirname, '..', '..', '..');
const SOURCE_DIRECTORY = join(PROJECT_DIRECTORY, 'src');
const SOURCE_FILE_PATTERN = /(?<!\.spec)\.tsx?$/;
const OUTSIDE_HOST_PATTERN = /https:\/\/([\w.-]+)/g;
/** The service a person knows, for each host the page may load script or a player from. */
const SERVICE_BY_HOST: Record<string, RegExp> = {
  'open.spotify.com': /Spotify/,
  'www.youtube-nocookie.com': /youtube-nocookie\.com/,
  'www.youtube.com': /youtube\.com/,
};

const appSource = readdirSync(join(SOURCE_DIRECTORY, 'app'), {
  recursive: true,
  encoding: 'utf8',
})
  .filter((file) => SOURCE_FILE_PATTERN.test(file))
  .map((file) => readFileSync(join(SOURCE_DIRECTORY, 'app', file), 'utf8'))
  .join('\n');
const privacy = PRIVACY_SECTIONS.flatMap(({ items }) => items).join('\n');

describe('agent docs content', () => {
  it('uses the app’s own name and licence', () => {
    const appConfig = readFileSync(
      join(PROJECT_DIRECTORY, 'app.config.ts'),
      'utf8',
    );
    const workspace = JSON.parse(
      readFileSync(join(PROJECT_DIRECTORY, '..', '..', 'package.json'), 'utf8'),
    ) as { license: string };

    assert.ok(appConfig.includes(`name: '${APP_NAME}'`));
    assert.ok(LICENSE.name.startsWith(workspace.license));
  });

  it('names only controls the app has', () => {
    const labels = quotedLabels();

    assert.ok(labels.length > 0);

    for (const label of labels) {
      assert.ok(
        new RegExp(`['"\`>]${label}['"\`<]`).test(appSource),
        `the app has no control called "${label}"`,
      );
    }
  });

  it('names every service the page may load script or a player from', () => {
    const directives = WEB_CONTENT_SECURITY_POLICY.split('; ')
      .filter((directive) => /^(frame|script)-src/.test(directive))
      .join(' ');
    const hosts = Array.from(
      directives.matchAll(OUTSIDE_HOST_PATTERN),
      ([, host]) => host,
    );

    assert.ok(hosts.length > 0);

    for (const host of hosts) {
      const service = SERVICE_BY_HOST[host];

      assert.ok(service, `privacy.md does not cover ${host}`);
      assert.match(privacy, service);
    }
  });

  it('names the lyrics service and what a lookup sends', () => {
    assert.match(appSource, /https:\/\/lrclib\.net\/api\/search/);
    assert.match(
      privacy,
      /lrclib\.net\): `Look up`.*title, the artist and the track length/,
    );
  });

  it('says that adding a YouTube video asks YouTube for its title', () => {
    assert.equal(new URL(YOUTUBE_OEMBED_URL).host, 'www.youtube.com');
    assert.match(privacy, /sends its link to YouTube to read the title/);
  });

  it('is the only place in the app’s source with the site’s address', () => {
    assert.ok(!appSource.includes(SITE_URL));
  });
});
