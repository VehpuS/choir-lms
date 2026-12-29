import assert from 'node:assert/strict';

import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { waitForTrack } from './page-helpers';
import { runScenario } from './scenario-runner';

// The account menu's `Back up and import` level, on a short phone with Drive
// connected, where the menu is longest: the top level fits, the group opens in
// the same card, and every way back returns to the menu before closing it.
const WAIT_MS = 5000;
/** An iPhone SE in Safari with its bars showing. */
const SHORT_PHONE = { height: 553, width: 375 };
const TOP_LEVEL_ROWS = [
  'Refresh authorization',
  'Forget session',
  'Back up and import',
  'Offline files',
  'Settings',
  'Privacy',
];
const GROUP_ROWS = [
  'Back up library',
  'Restore from backup',
  'Import shared library',
];

void runScenario({
  drive: { state: 'authorized' },
  library: { playlists: [], sources: [buildMockSource('Alto Part')] },
  steps: async ({ page, pass, shot }) => {
    const row = (name: string) =>
      page.getByRole('button', { exact: true, name });
    const trigger = page
      .getByLabel('Open Drive session menu')
      .filter({ visible: true });
    const group = row('Back up and import');
    const back = row('Back to account menu');

    const expectTopLevel = async () => {
      await group.waitFor({ timeout: WAIT_MS });
      assert.equal(await back.count(), 0, 'the group is still open');
      for (const name of GROUP_ROWS) {
        assert.equal(await row(name).count(), 0, `${name} is at the top level`);
      }
    };
    const expectGroup = async () => {
      await back.waitFor({ timeout: WAIT_MS });
      for (const name of GROUP_ROWS) {
        await row(name).waitFor({ timeout: WAIT_MS });
      }
      assert.equal(await row('Settings').count(), 0, 'the menu is still shown');
    };
    const expectFocusOn = async (label: string) => {
      await page.waitForFunction(
        (expected) =>
          document.activeElement?.getAttribute('aria-label') === expected,
        label,
        { timeout: WAIT_MS },
      );
    };

    await waitForTrack(page, 'Alto Part');
    await page.setViewportSize(SHORT_PHONE);
    await trigger.click();
    await expectTopLevel();

    const tabs = await page
      .getByLabel('Practice tools', { exact: true })
      .boundingBox();

    assert.ok(tabs, 'the tab bar is not shown');
    for (const name of TOP_LEVEL_ROWS) {
      const box = await row(name).boundingBox();

      // Not scrolled: each row, the last included, clears the tab bar.
      assert.ok(box, `${name} is not shown`);
      assert.ok(box.y + box.height <= tabs.y, `${name} is under the tab bar`);
    }
    await shot('1-top-level');
    pass('The menu has six rows, all above the tab bar on a short phone');

    await group.click();
    await expectGroup();
    await expectFocusOn('Back to account menu');
    await shot('2-back-up-and-import');
    pass('Back up and import shows its three actions in the same card');

    await back.click();
    await expectTopLevel();
    await expectFocusOn('Back up and import');
    pass('The back button returns to the menu, on the button that opened it');

    await group.click();
    await expectGroup();
    await page.keyboard.press('Escape');
    await expectTopLevel();
    await page.keyboard.press('Escape');
    await group.waitFor({ state: 'detached', timeout: WAIT_MS });
    pass('Escape returns to the menu, and a second Escape closes it');

    const appUrl = page.url();

    await trigger.click();
    await group.click();
    await expectGroup();
    await page.goBack({ timeout: WAIT_MS });
    await expectTopLevel();
    await page.goBack({ timeout: WAIT_MS });
    await group.waitFor({ state: 'detached', timeout: WAIT_MS });
    assert.equal(page.url(), appUrl, 'Back left the app');
    pass("The browser's Back goes up one level at a time and stays in the app");

    // Closed from inside the group, the menu opens at its top level again.
    await trigger.click();
    await group.click();
    await expectGroup();
    await trigger.click();
    await back.waitFor({ state: 'detached', timeout: WAIT_MS });
    await trigger.click();
    await expectTopLevel();
    pass('The menu always opens at its top level');

    await group.click();
    await row('Import shared library').click();
    await back.waitFor({ state: 'detached', timeout: WAIT_MS });
    await page
      .getByText('Import shared library', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    pass('Choosing an action closes the menu and opens its sheet');
  },
});
