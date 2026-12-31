import assert from 'node:assert/strict';

import type { Page } from 'playwright';

import {
  AGENT_PERMISSION_ACTIONS,
  AGENT_PERMISSION_COPY,
  AGENT_TOOLS_SETTINGS_COPY,
} from '../../packages/mobile-rehearsal-player/src/app/agent-tools/permissions/agent-permission-model';
import { AGENT_TOOL_NAMES } from '../../packages/mobile-rehearsal-player/src/app/agent-tools/tools/tool-names';
import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import {
  listAgentTools,
  offerAgentTools,
  startAgentCall,
} from './agent-tools-stub';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// An agent prepares practice material and plays it (agent-access 3.5): it
// finds a track, makes a loop, marks a place, puts the loop in a playlist and
// plays that. Each permission is asked for once, and each step shows on the
// screen. With adding switched off, looking still works.
const WAIT_MS = 5000;
const PLAY_WAIT_MS = 25_000;
const TONE_SECONDS = 30;
const LOOP = 'Tricky bars';
const PLAYLIST = 'Hard parts';
const LOOK = AGENT_PERMISSION_COPY.look;
const ADD = AGENT_PERMISSION_COPY.add;

const alto = buildMockSource('Alto Part', { durationMs: TONE_SECONDS * 1000 });
// The library has no length for this one: its file does.
const tenor = buildMockSource('Tenor Part', { durationMs: undefined });
const LOOP_INPUT = {
  endSeconds: 12,
  item: 'Alto Part',
  name: LOOP,
  startSeconds: 4,
};

const call = async (
  page: Page,
  name: (typeof AGENT_TOOL_NAMES)[number],
  input: Record<string, unknown>,
  timeoutMs?: number,
) => {
  const answer = await (
    await startAgentCall(page, name, input)
  ).answer(timeoutMs);

  assert.equal(answer.isError, false, `${name}: ${answer.text}`);

  return answer.text;
};

const allow = async (page: Page, title: string) => {
  await page.getByText(title, { exact: true }).waitFor({ timeout: WAIT_MS });
  await page
    .getByLabel(AGENT_PERMISSION_ACTIONS.allow, { exact: true })
    .click();
};

const readRef = (text: string) => {
  const [, ref] = /"ref":"([a-z]+-\d+)"/.exec(text) ?? [];

  assert.ok(ref, `no ref in ${text}`);

  return ref;
};

void runScenario({
  drive: {
    media: Object.fromEntries(
      [alto, tenor].map(({ driveFileId }) => [
        driveFileId,
        buildToneMedia({ seconds: TONE_SECONDS }),
      ]),
    ),
    state: 'authorized',
  },
  library: { playlists: [], sources: [alto, tenor] },
  steps: async ({ page, pass, session, shot }) => {
    await waitForTrack(page, 'Alto Part');
    await offerAgentTools(page);
    await page.reload();
    await waitForTrack(page, 'Alto Part');
    await waitUntil(
      async () =>
        (await listAgentTools(page)).length === AGENT_TOOL_NAMES.length,
      'the tools were not registered',
    );

    const wrong = await (
      await startAgentCall(page, 'create_loop', {
        ...LOOP_INPUT,
        endSeconds: 1,
      })
    ).answer();

    assert.equal(wrong.isError, true);
    assert.equal(
      await page
        .getByLabel(AGENT_PERMISSION_ACTIONS.allow, { exact: true })
        .count(),
      0,
      'asked about a call that makes no sense',
    );
    pass('A loop that ends before it starts is refused without asking');

    const first = await startAgentCall(page, 'create_loop', LOOP_INPUT);

    await allow(page, LOOK.title);
    await page.getByText(ADD.title, { exact: true }).waitFor({
      timeout: WAIT_MS,
    });
    await shot('1-add-question');
    await allow(page, ADD.title);

    const created = await first.answer();

    assert.equal(created.isError, false, created.text);
    await page.getByText('Loops', { exact: true }).first().click();
    await page.getByText(LOOP).first().waitFor({ timeout: WAIT_MS });
    await shot('2-loop');
    pass('Adding asks for both permissions, then the loop is in the Library');

    assert.match(
      await call(page, 'add_markers', {
        item: 'Alto Part',
        markers: [{ atSeconds: 6, name: 'Letter B' }],
      }),
      /"name":"Letter B","atSeconds":6/,
    );

    const pastEnd = await (
      await startAgentCall(page, 'create_loop', {
        ...LOOP_INPUT,
        endSeconds: TONE_SECONDS + 5,
        item: 'Tenor Part',
      })
    ).answer(PLAY_WAIT_MS);

    assert.equal(pastEnd.isError, true);
    assert.match(pastEnd.text, /only 30(\.\d+)? seconds long/);
    assert.match(
      await call(page, 'get_playback', {}),
      /"state":"nothing loaded"/,
    );
    pass('A length the library lacks is read from the file, playing nothing');

    const playlist = await call(page, 'create_playlist', {
      items: [readRef(created.text)],
      name: PLAYLIST,
    });

    await call(page, 'add_to_playlist', {
      items: ['Alto Part'],
      playlist: PLAYLIST,
    });
    await page.getByText('Playlists', { exact: true }).first().click();
    await page.getByText(PLAYLIST).first().waitFor({ timeout: WAIT_MS });
    await shot('3-playlist');
    pass('The playlist is in the Library, and nothing was asked again');

    assert.match(
      await call(
        page,
        'play_items',
        { items: [readRef(playlist)] },
        PLAY_WAIT_MS,
      ),
      /"state":"playing".*"name":"Tricky bars".*"itemCount":2/,
    );
    assert.match(
      await call(page, 'control_playback', { action: 'next' }, PLAY_WAIT_MS),
      /"state":"playing".*"name":"Alto Part"/,
    );
    assert.match(
      await call(page, 'control_playback', { action: 'set_speed', value: 0.8 }),
      /"speed":0.8/,
    );
    assert.match(
      await call(page, 'control_playback', { action: 'seek', value: 20 }),
      /"positionSeconds":2[01]/,
    );
    assert.match(
      await call(page, 'control_playback', { action: 'pause' }),
      /"state":"paused"/,
    );
    await shot('4-played');
    pass('It plays the playlist, moves on, slows down, seeks and pauses');
    session.expectNoConsoleErrors();

    await page.getByLabel('Open Drive session menu').first().click();
    await page.getByText('Settings', { exact: true }).click();
    await page
      .getByLabel(AGENT_TOOLS_SETTINGS_COPY.settingsTitle, { exact: true })
      .click();
    const add = page.getByLabel(ADD.settingsTitle, { exact: true });

    await add.click({ timeout: WAIT_MS });
    await waitUntil(
      async () => (await add.getAttribute('aria-checked')) === 'false',
      'adding stayed on',
    );

    const refused = await (
      await startAgentCall(page, 'create_loop', { ...LOOP_INPUT, name: 'More' })
    ).answer();

    assert.equal(refused.isError, true);
    assert.match(refused.text, /has not allowed agents to add/);
    assert.match(await call(page, 'find_items', { kind: 'loop' }), /"total":1/);
    pass('With adding switched off, looking still works and nothing is added');
  },
});
