import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createNativeDebugLogShare } from './debug-log-native-share';

describe('native debug log share', () => {
  it('opens the share sheet with the log text and the file name as its title', async () => {
    const opened: Array<{ message: string; title: string }> = [];
    const share = createNativeDebugLogShare({
      openShareSheet: async (content) => {
        opened.push(content);

        return { action: 'sharedAction' };
      },
      setClipboard: async () => true,
    });

    assert.equal(await share.share('{"a":1}', 'log.json'), 'shared');
    assert.deepEqual(opened, [{ message: '{"a":1}', title: 'log.json' }]);
  });

  it('tells a closed sheet apart from a share', async () => {
    const share = createNativeDebugLogShare({
      openShareSheet: async () => ({ action: 'dismissedAction' }),
      setClipboard: async () => true,
    });

    assert.equal(await share.share('x', 'log.json'), 'dismissed');
  });

  it('reports a sheet that fails instead of throwing', async () => {
    const share = createNativeDebugLogShare({
      openShareSheet: async () => {
        throw new Error('TransactionTooLargeException');
      },
      setClipboard: async () => true,
    });

    assert.equal(await share.share('x', 'log.json'), 'failed');
  });

  it('copies through the clipboard, false when it refuses or fails', async () => {
    const copied: string[] = [];
    const works = createNativeDebugLogShare({
      openShareSheet: async () => ({ action: 'sharedAction' }),
      setClipboard: async (text) => {
        copied.push(text);

        return true;
      },
    });
    const refuses = createNativeDebugLogShare({
      openShareSheet: async () => ({ action: 'sharedAction' }),
      setClipboard: async () => false,
    });
    const throws = createNativeDebugLogShare({
      openShareSheet: async () => ({ action: 'sharedAction' }),
      setClipboard: async () => {
        throw new Error('no module');
      },
    });

    assert.equal(await works.copy('log'), true);
    assert.deepEqual(copied, ['log']);
    assert.equal(await refuses.copy('log'), false);
    assert.equal(await throws.copy('log'), false);
  });
});
