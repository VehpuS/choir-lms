import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { createBrowserDebugLogScope } from './debug-log-browser.web';

type Scope = { document?: unknown };

const scope = () => globalThis as unknown as Scope;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(() => {
  // A page, as far as the scope can tell.
  scope().document = {};
});

afterEach(() => {
  delete scope().document;
});

describe('browser debug log scope timers', () => {
  it('repeats until stopped: an interval, not a one-shot', async () => {
    const browser = createBrowserDebugLogScope();
    let calls = 0;
    const handle = browser?.repeat(() => (calls += 1), 5);

    await sleep(80);
    browser?.stopRepeating(handle);

    const stoppedAt = calls;

    await sleep(40);

    assert.ok(stoppedAt >= 4, `fired ${stoppedAt} times in 80 ms`);
    // A timer that starts another from its callback would fire thousands of times here.
    assert.ok(stoppedAt <= 20, `fired ${stoppedAt} times in 80 ms`);
    assert.equal(calls, stoppedAt);
  });

  it('is nothing where there is no page', () => {
    delete scope().document;

    assert.equal(createBrowserDebugLogScope(), null);
  });
});
