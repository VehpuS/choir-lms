import assert from 'node:assert/strict';
import { join } from 'node:path';
import type { Page } from 'playwright';

import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// agent-access 1.6 and 1.7: the page describes the app to a reader that runs no
// scripts, and gives way once the app has started.
const MIN_TOUCH_TARGET_PX = 44;
const SCREENS = [
  { height: 844, name: 'phone', width: 390 },
  { height: 390, name: 'phone-on-its-side', width: 844 },
  { height: 900, name: 'desktop', width: 1440 },
];

/** Sizes of the description, which scrolls by itself because the page body does not. */
const readScroll = (page: Page) =>
  page.locator('main.agent-docs').evaluate((main) => ({
    bodyWidth: document.documentElement.scrollWidth,
    clientHeight: main.clientHeight,
    clientWidth: main.clientWidth,
    scrollHeight: main.scrollHeight,
    scrollWidth: main.scrollWidth,
    windowHeight: window.innerHeight,
    windowWidth: window.innerWidth,
  }));

void runScenario({
  library: { playlists: [], sources: [buildMockSource('Soprano Part')] },
  // Only Chromium turns scripting off in a way that also shows <noscript>.
  requires: ['chromium'],
  steps: async ({ page, pass, session, shot }) => {
    await waitForTrack(page, 'Soprano Part');
    assert.equal(await page.locator('main.agent-docs').count(), 0);
    pass('The running app has replaced the description');
    await shot('agent-page-app');

    for (const { name, ...viewport } of SCREENS) {
      const context = await session.browser.newContext({
        javaScriptEnabled: false,
        viewport,
      });
      const reader = await context.newPage();

      await reader.goto(session.url);

      const main = reader.locator('main.agent-docs');

      await waitUntil(
        async () =>
          (await main.evaluate(
            (element) => getComputedStyle(element).opacity,
          )) === '1',
        'the description did not appear',
      );
      assert.equal(await reader.getByRole('heading', { level: 1 }).count(), 1);
      await reader
        .getByRole('heading', { level: 1, name: 'Choir LMS' })
        .waitFor();

      const text = await main.innerText();

      assert.match(text, /rehearsal player for choir singers/);
      assert.match(text, /Google Drive/);
      assert.match(text, /YouTube/);
      assert.match(text, /loops/);
      assert.match(text, /playlists/);
      assert.match(text, /invite-only for now/);
      assert.match(text, /needs JavaScript, which is turned off/);
      assert.doesNotMatch(text, /Loading the app/);

      const scroll = await readScroll(reader);

      assert.ok(
        scroll.scrollWidth <= scroll.clientWidth &&
          scroll.bodyWidth <= scroll.windowWidth,
        `${name}: scrolls sideways (${JSON.stringify(scroll)})`,
      );
      assert.ok(
        scroll.clientHeight <= scroll.windowHeight,
        `${name}: taller than the window, so its end is out of reach`,
      );
      await reader.screenshot({
        path: join(
          process.argv[2] ?? 'browser-session-output',
          `agent-page-${name}.png`,
        ),
      });

      const lastLink = main.getByRole('link').last();

      await lastLink.scrollIntoViewIfNeeded();

      const box = await lastLink.boundingBox();

      assert.ok(box, `${name}: the last link is not shown`);
      assert.ok(box.height >= MIN_TOUCH_TARGET_PX);
      assert.ok(
        box.y >= 0 && box.y + box.height <= viewport.height,
        `${name}: the last link stays out of reach`,
      );
      await context.close();
      pass(`Without JavaScript the page describes the app (${name})`);
    }
  },
});
