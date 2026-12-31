import assert from 'node:assert/strict';

import type { Page } from 'playwright';

import {
  AGENT_PERMISSION_ACTIONS,
  AGENT_PERMISSION_COPY,
  AGENT_TOOLS_SETTINGS_COPY,
} from '../../packages/mobile-rehearsal-player/src/app/agent-tools/permissions/agent-permission-model';
import { AGENT_TOOLS } from '../../packages/mobile-rehearsal-player/src/app/agent-tools/tools';
import { withMockTags } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';
import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import {
  listAgentTools,
  offerAgentTools,
  startAgentCall,
} from './agent-tools-stub';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// The tools an AI agent in the browser can use (agent-access stage 3). A
// browser without them shows nothing new. In one that has them, the first call
// waits for the user's answer, the next one does not ask, and what is switched
// off in Settings is refused with a reason the agent can read.
const WAIT_MS = 5000;
const TONE_SECONDS = 30;
const LOOK = AGENT_PERMISSION_COPY.look;
const ADD = AGENT_PERMISSION_COPY.add;

const alto = withMockTags(
  buildMockSource('Alto Part', { durationMs: TONE_SECONDS * 1000 }),
  ['mass'],
);
const tenor = buildMockSource('Tenor Part');

const openSettings = async (page: Page) => {
  await page.getByLabel('Open Drive session menu').first().click();
  await page.getByText('Settings', { exact: true }).click();
  await page.getByText('Bulk selections').first().waitFor({ timeout: WAIT_MS });
};

void runScenario({
  drive: {
    media: { [alto.driveFileId]: buildToneMedia({ seconds: TONE_SECONDS }) },
    state: 'authorized',
  },
  library: { playlists: [], sources: [alto, tenor] },
  steps: async ({ page, pass, session, shot }) => {
    const settingsRow = page.getByLabel(
      AGENT_TOOLS_SETTINGS_COPY.settingsTitle,
      { exact: true },
    );
    const question = page.getByText(LOOK.title, { exact: true });

    await waitForTrack(page, 'Alto Part');
    await openSettings(page);
    assert.equal(await settingsRow.count(), 0, 'Settings lists Agent tools');
    session.expectNoConsoleErrors();
    pass('A browser without agent tools shows nothing new');

    await offerAgentTools(page);
    await page.reload();
    await waitForTrack(page, 'Alto Part');
    await waitUntil(
      async () => (await listAgentTools(page)).length === AGENT_TOOLS.length,
      'the tools were not registered',
    );
    assert.deepEqual(
      (await listAgentTools(page)).sort(),
      AGENT_TOOLS.map(({ name }) => name).sort(),
    );
    assert.equal(await question.count(), 0, 'asked before an agent called');
    pass('The page offers exactly its own tools, and asks nothing yet');

    const first = await startAgentCall(page, 'find_items', { tag: 'mass' });

    await question.waitFor({ timeout: WAIT_MS });
    assert.equal(await first.readAnswer(), null, 'answered before the user');
    await shot('1-look-question');
    await page
      .getByLabel(AGENT_PERMISSION_ACTIONS.allow, { exact: true })
      .click();

    const found = await first.answer();

    assert.equal(found.isError, false, found.text);
    assert.match(found.text, /"name":"Alto Part"/);
    assert.match(found.text, /"total":1/);
    assert.ok(!found.text.includes(alto.driveFileId), 'a Drive id was given');
    pass('The first call waits for Allow, then lists what it asked for');

    await page.getByText('Tracks', { exact: true }).first().click();
    await page.getByLabel('Play Alto Part').first().click();
    await waitUntil(async () => {
      const playback = await startAgentCall(page, 'get_playback');

      return /"state":"playing".*"name":"Alto Part"/.test(
        (await playback.answer()).text,
      );
    }, 'get_playback did not report the playing track');
    assert.equal(await question.count(), 0, 'asked a second time');
    pass('Later calls do not ask, and report what is playing');

    await openSettings(page);
    await settingsRow.click();
    const look = page.getByLabel(LOOK.settingsTitle, { exact: true });
    const add = page.getByLabel(ADD.settingsTitle, { exact: true });

    await look.waitFor({ timeout: WAIT_MS });
    assert.equal(await look.getAttribute('aria-checked'), 'true');
    assert.equal(await add.getAttribute('aria-checked'), 'false');
    await shot('2-settings');
    await look.click();
    await waitUntil(
      async () => (await add.getAttribute('aria-disabled')) === 'true',
      'adding stayed available without looking',
    );

    const refused = await (await startAgentCall(page, 'find_items')).answer();

    assert.equal(refused.isError, true);
    assert.match(refused.text, /has not allowed agents/);
    assert.ok(!refused.text.includes('Alto Part'));
    assert.equal(await question.count(), 0, 'a refusal was asked again');
    pass('Switched off in Settings, a call is refused without asking');

    await page.reload();
    await waitForTrack(page, 'Alto Part');
    await waitUntil(
      async () => (await listAgentTools(page)).length > 0,
      'the tools were not registered after a reload',
    );
    assert.equal(
      (await (await startAgentCall(page, 'find_items')).answer()).isError,
      true,
      'the answer was forgotten',
    );
    pass('The answers last across a reload');
  },
});
