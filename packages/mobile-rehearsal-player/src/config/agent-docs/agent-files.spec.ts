import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { before, describe, it } from 'node:test';

import { buildAgentFiles } from './agent-files';
import {
  APP_NAME,
  PAGES,
  PRIVACY_SECTIONS,
  SHORT_DESCRIPTION,
  SITE_URL,
  SOURCE_URL,
  TRAINING_CRAWLERS,
} from './content';
import { skillPath } from './render-markdown';

// The generated files are committed (openspec/changes/agent-access, Decision 2),
// so these read what is served, and compare it with what the source generates.
const PUBLIC_DIRECTORY = join(__dirname, '..', '..', '..', 'public');
const REPOSITORY_ROOT = join(PUBLIC_DIRECTORY, '..', '..', '..');
const SITE_LINK_PATTERN = new RegExp(
  `${SITE_URL.replace(/[./]/g, '\\$&')}[\\w./-]*`,
  'g',
);
const INVITE_PATTERN = /invite/i;
const TRAILING_DOT_PATTERN = /\.$/;
/** Files that name the app to a reader; the others hold only addresses and rules. */
const FILES_NAMING_THE_APP = [
  skillPath(),
  'agent-root/agent-skills-entry.json',
  'about.md',
  'agent-root/ai-catalog-entry.json',
  'agents.md',
  'ai-catalog.json',
  'index.html',
  'library-file.md',
  'llms.txt',
  'privacy.html',
  'privacy.md',
  'use.md',
];

const readPublic = (file: string) =>
  readFileSync(join(PUBLIC_DIRECTORY, file), 'utf8');

/** What one crawler may fetch, by RFC 9309: the group that names it, else `*`. */
const readRobotsGroup = (robots: string, crawler: string) => {
  const groups: { agents: string[]; rules: string[] }[] = [];

  for (const line of robots.split('\n')) {
    const [field, value = ''] = line.split(/:\s*/, 2);

    if (/^user-agent$/i.test(field)) {
      const last = groups.at(-1);

      if (last && last.rules.length === 0) {
        last.agents.push(value);
      } else {
        groups.push({ agents: [value], rules: [] });
      }
    } else if (/^(allow|disallow)$/i.test(field)) {
      groups.at(-1)?.rules.push(line);
    }
  }

  return (
    groups.find(({ agents }) => agents.includes(crawler)) ??
    groups.find(({ agents }) => agents.includes('*'))
  )?.rules;
};

describe('agent files', () => {
  let generated: Record<string, string>;

  before(async () => {
    generated = await buildAgentFiles(PUBLIC_DIRECTORY);
  });

  it('are committed as the source generates them', () => {
    for (const [file, content] of Object.entries(generated)) {
      assert.ok(
        existsSync(join(PUBLIC_DIRECTORY, file)) &&
          readPublic(file) === content,
        `public/${file} is stale: run "npm exec -- nx run mobile-rehearsal-player:agent-docs"`,
      );
    }
  });

  it('link only to files the site serves', () => {
    for (const file of Object.keys(generated)) {
      for (const [address] of readPublic(file).matchAll(SITE_LINK_PATTERN)) {
        const path = address
          .slice(SITE_URL.length)
          .replace(TRAILING_DOT_PATTERN, '');

        assert.ok(
          existsSync(join(PUBLIC_DIRECTORY, path)),
          `${file} links to ${address}, which is not in public/`,
        );
      }
    }
  });

  it('link to a licence file that exists', () => {
    assert.match(generated['about.md'], /blob\/main\/LICENSE\)/);
    assert.ok(existsSync(join(REPOSITORY_ROOT, 'LICENSE')));
  });

  it('all say that connecting Drive is limited, while it is', () => {
    for (const file of FILES_NAMING_THE_APP) {
      assert.match(
        readPublic(file),
        INVITE_PATTERN,
        `${file} does not say that connecting Google Drive is invite-only`,
      );
    }
  });

  it('say it in the first lines of what agents read alone', async () => {
    const summary = /^> (.+)$/m.exec(readPublic('llms.txt'))?.[1] ?? '';
    const invited = await buildAgentFiles(PUBLIC_DIRECTORY, 'invite-only');
    const catalog = JSON.parse(invited['ai-catalog.json']) as {
      entries: { description: string }[];
    };

    assert.match(summary, INVITE_PATTERN);

    for (const { description } of catalog.entries) {
      assert.match(description, INVITE_PATTERN);
    }
  });

  it('say nothing of an invite once the app is open', async () => {
    const open = await buildAgentFiles(PUBLIC_DIRECTORY, 'open');

    for (const [file, content] of Object.entries(open)) {
      assert.doesNotMatch(content, INVITE_PATTERN, `${file} says invite`);
    }

    for (const file of FILES_NAMING_THE_APP) {
      assert.match(open[file], /Google sign-in/, `${file} omits the sign-in`);
    }
  });

  it('list every page in llms.txt, the sitemap and the page itself', () => {
    for (const { file } of PAGES) {
      for (const list of ['llms.txt', 'sitemap.xml', 'index.html']) {
        const listed =
          list === 'index.html' && file === 'privacy.md'
            ? 'privacy.html'
            : file;

        assert.ok(
          readPublic(list).includes(`${SITE_URL}${listed}`),
          `${list} does not list ${listed}`,
        );
      }
    }
  });

  it('give the page one heading, valid structured data and its own links', () => {
    const html = readPublic('index.html');
    const data =
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(
        html,
      )?.[1];
    const parsed = JSON.parse(data ?? '') as Record<string, unknown>;

    assert.equal(html.match(/<h1>/g)?.length, 1);
    assert.match(
      html,
      /<header class="agent-docs-start">[\s\S]*<h1>Choir LMS<\/h1>[\s\S]*<\/header>\s*<h2>About the app<\/h2>/,
    );
    assert.match(html, /<div id="root">[\s\S]*<\/main>[\s\S]*<\/div>/);
    assert.equal(parsed['@type'], 'WebApplication');
    assert.equal(parsed.name, APP_NAME);
    assert.equal(parsed.url, SITE_URL);
    assert.ok(html.includes(`href="${SOURCE_URL}"`));
  });

  it('give people a privacy page with every word of the markdown one', () => {
    const html = readPublic('privacy.html');
    const plain = (text: string) =>
      text
        .replace(/<style>[\s\S]*?<\/style>|<title>[\s\S]*?<\/title>/g, '')
        .replace(/<[^>]+>/g, '')
        .replace(/[`\s]+/g, '');

    for (const { items, title } of PRIVACY_SECTIONS) {
      for (const text of [title, ...items]) {
        assert.ok(plain(html).includes(plain(text)), `missing: ${text}`);
      }
    }

    assert.equal(html.match(/<h1>/g)?.length, 1);
    assert.doesNotMatch(html, /<script/);
    assert.match(
      readPublic('index.html'),
      /href="[^"]*privacy\.html"\s*>Privacy</,
    );
  });

  it('keep the hand-written description and link previews in step', () => {
    const contents = Array.from(
      readPublic('index.html').matchAll(
        /<meta\s+(?:name|property)="(?:og:)?description"\s+content="([^"]+)"/g,
      ),
      ([, content]) => content,
    );

    assert.deepEqual(contents, [SHORT_DESCRIPTION, SHORT_DESCRIPTION]);
  });

  it('close the site to training crawlers and to no one else', () => {
    const robots = readPublic('agent-root/robots.txt');
    const { pathname } = new URL(SITE_URL);

    for (const crawler of TRAINING_CRAWLERS) {
      assert.deepEqual(readRobotsGroup(robots, crawler), [
        `Disallow: ${pathname}`,
      ]);
    }

    for (const crawler of [
      'Googlebot',
      'OAI-SearchBot',
      'ChatGPT-User',
      'Claude-SearchBot',
      'Claude-User',
      'PerplexityBot',
      'meta-webindexer',
      'Amzn-SearchBot',
    ]) {
      assert.deepEqual(readRobotsGroup(robots, crawler), [
        `Allow: ${pathname}`,
      ]);
    }
  });

  it('point the host at this site’s own catalog', () => {
    const entry = JSON.parse(
      readPublic('agent-root/ai-catalog-entry.json'),
    ) as { type: string; url: string };

    assert.equal(entry.type, 'application/ai-catalog+json');
    assert.equal(entry.url, `${SITE_URL}ai-catalog.json`);
  });
});
