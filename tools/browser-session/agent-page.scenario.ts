import assert from 'node:assert/strict';
import { join } from 'node:path';
import type { Page } from 'playwright';

import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// agent-access 1.6, 1.7 and 1.14: the page opens on a calm first screen while the
// app loads, describes the app to a reader that runs no scripts, and gives way
// once the app has started. The privacy page reads as a page.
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

const outputPath = (name: string) =>
  join(process.argv[2] ?? 'browser-session-output', `${name}.png`);

const waitUntilShown = (page: Page) =>
  waitUntil(
    async () =>
      (await page
        .locator('main.agent-docs')
        .evaluate((element) => getComputedStyle(element).opacity)) === '1',
    'the description did not appear',
  );

/** The first screen holds the icon, the name, one line and the status, unscrolled. */
const expectCalmStart = async (page: Page, name: string, status: RegExp) => {
  const start = page.locator('.agent-docs-start');
  const icon = start.locator('img');

  await waitUntil(
    () =>
      icon.evaluate((image) => (image as HTMLImageElement).naturalWidth > 0),
    `${name}: the icon did not load`,
  );

  for (const part of [
    icon,
    start.getByRole('heading', { level: 1, name: 'Choir LMS' }),
    start.getByText(/Rehearse with your choir's audio/),
    start.getByText(status),
  ]) {
    const box = await part.boundingBox();

    assert.ok(box, `${name}: a part of the first screen is not shown`);
    assert.ok(
      box.y >= 0 && box.y + box.height <= (page.viewportSize()?.height ?? 0),
      `${name}: a part of the first screen needs scrolling`,
    );
  }
};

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

      await waitUntilShown(reader);
      await expectCalmStart(reader, name, /needs JavaScript/);
      assert.ok(
        ((
          await reader
            .getByRole('heading', { name: 'About the app' })
            .boundingBox()
        )?.y ?? Infinity) < viewport.height,
        `${name}: nothing on the first screen shows that there is more below`,
      );
      assert.equal(await reader.getByRole('heading', { level: 1 }).count(), 1);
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
      await reader.screenshot({ path: outputPath(`agent-page-${name}`) });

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

    for (const { name, ...viewport } of SCREENS) {
      const context = await session.browser.newContext({ viewport });

      // The app's code never arrives, which holds the page at its loading state.
      await context.route(/\.js(\?|$)/, (route) => route.abort());

      const visitor = await context.newPage();

      await visitor.goto(session.url);
      await waitUntilShown(visitor);
      await expectCalmStart(visitor, name, /Loading the app/);
      await visitor.screenshot({ path: outputPath(`loading-page-${name}`) });

      await visitor.goto(new URL('privacy.html', session.url).href);
      await visitor
        .getByRole('heading', { level: 1, name: 'Privacy' })
        .waitFor();
      assert.match(
        await visitor.locator('main').innerText(),
        /What stays on your device/,
      );
      assert.ok(
        await visitor.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        `${name}: the privacy page scrolls sideways`,
      );
      await visitor.screenshot({ path: outputPath(`privacy-page-${name}`) });

      const back = visitor.getByRole('link', { name: 'Open Choir LMS' });

      await back.scrollIntoViewIfNeeded();
      assert.ok(
        ((await back.boundingBox())?.height ?? 0) >= MIN_TOUCH_TARGET_PX,
      );
      await context.close();
      pass(
        `The loading page is calm and the privacy page reads as a page (${name})`,
      );
    }
  },
});
