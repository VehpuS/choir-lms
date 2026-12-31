import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  AGENT_PERMISSIONS_KEY,
  createAgentPermissionStore,
} from './agent-permission-store';

const createStorage = (stored: Record<string, string> = {}) => ({
  getItem: async (key: string) => stored[key] ?? null,
  setItem: async (key: string, value: string) => {
    stored[key] = value;
  },
  stored,
});

/** Lets the waiting call get as far as its question. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

describe('agent permission store', () => {
  it('asks once, keeps the answer on the device and does not ask again', async () => {
    const storage = createStorage();
    const store = createAgentPermissionStore(storage);
    const first = store.request('look');
    const second = store.request('look');

    await settle();
    assert.equal(store.getSnapshot().asking, 'look');

    await store.set('look', 'allowed');

    assert.deepEqual(await Promise.all([first, second]), [
      { outcome: 'allowed', permission: 'look' },
      { outcome: 'allowed', permission: 'look' },
    ]);
    assert.equal(store.getSnapshot().asking, null);
    assert.deepEqual(JSON.parse(storage.stored[AGENT_PERMISSIONS_KEY] ?? ''), {
      look: 'allowed',
    });

    const reopened = createAgentPermissionStore(storage);

    assert.deepEqual(await reopened.request('look'), {
      outcome: 'allowed',
      permission: 'look',
    });
  });

  it('asks for looking before adding, each once', async () => {
    const store = createAgentPermissionStore(createStorage());
    const request = store.request('add');

    await settle();
    assert.equal(store.getSnapshot().asking, 'look');
    await store.set('look', 'allowed');
    await settle();
    assert.equal(store.getSnapshot().asking, 'add');
    await store.set('add', 'refused');

    assert.deepEqual(await request, { outcome: 'refused', permission: 'add' });
    assert.equal((await store.request('look')).outcome, 'allowed');
    assert.equal((await store.request('add')).outcome, 'refused');
    assert.equal(store.getSnapshot().asking, null);
  });

  it('needs looking for adding, whatever was answered for adding', async () => {
    const store = createAgentPermissionStore(
      createStorage({
        [AGENT_PERMISSIONS_KEY]: '{"look":"refused","add":"allowed"}',
      }),
    );

    assert.deepEqual(await store.request('add'), {
      outcome: 'refused',
      permission: 'look',
    });
  });

  it('counts a closed question as no for this time only', async () => {
    const storage = createStorage();
    const store = createAgentPermissionStore(storage);
    const request = store.request('look');

    await settle();
    store.dismiss('look');

    assert.equal((await request).outcome, 'dismissed');
    assert.deepEqual(storage.stored, {});

    void store.request('look');
    await settle();
    assert.equal(store.getSnapshot().asking, 'look');
  });

  it('takes the question away when the agent stops waiting', async () => {
    const store = createAgentPermissionStore(createStorage());
    const controller = new AbortController();
    const request = store.request('look', controller.signal);

    await settle();
    controller.abort();

    assert.equal((await request).outcome, 'cancelled');
    assert.equal(store.getSnapshot().asking, null);
  });

  it('asks again when the stored answers cannot be read', async () => {
    const store = createAgentPermissionStore(
      createStorage({ [AGENT_PERMISSIONS_KEY]: '{"look":' }),
    );

    void store.request('look');
    await settle();
    assert.equal(store.getSnapshot().asking, 'look');
  });
});
