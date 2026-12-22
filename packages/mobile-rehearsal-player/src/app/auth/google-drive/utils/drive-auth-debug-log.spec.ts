import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DriveAuthorizationState } from '@org/google-drive';

import {
  createDriveAuthorizationLog,
  describeDriveAuthorization,
} from './drive-auth-debug-log';

const READ_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const WRITE_SCOPE = `${READ_SCOPE} https://www.googleapis.com/auth/drive.file`;
const NOW = Date.parse('2026-12-18T10:00:00.000Z');

const authorized = (
  patch: Partial<DriveAuthorizationState> = {},
): DriveAuthorizationState => ({
  accessToken: 'ya29.secret-token-value',
  expiresAt: '2026-12-18T10:45:00.000Z',
  scope: READ_SCOPE,
  status: 'authorized',
  ...patch,
});

const setup = () => {
  const events: Array<{ area: string; event: string; data?: unknown }> = [];
  const log = createDriveAuthorizationLog({
    now: () => NOW,
    record: (area, event, data) => events.push({ area, event, data }),
  });

  return { events, log };
};

describe('describeDriveAuthorization', () => {
  it('says the status, write access and minutes left, never the token', () => {
    const described = describeDriveAuthorization(authorized(), NOW);

    assert.deepEqual(described, {
      canWrite: false,
      error: null,
      hasSession: true,
      minutesLeft: 45,
      status: 'authorized',
    });
    assert.ok(!JSON.stringify(described).includes('secret'));
  });

  it('says when the session can write and when the expiry is unknown', () => {
    assert.deepEqual(
      describeDriveAuthorization(
        { scope: WRITE_SCOPE, status: 'expired', error: 'Session ended' },
        NOW,
      ),
      {
        canWrite: false,
        error: 'Session ended',
        hasSession: false,
        minutesLeft: null,
        status: 'expired',
      },
    );
    assert.equal(
      describeDriveAuthorization(authorized({ scope: WRITE_SCOPE }), NOW)
        .canWrite,
      true,
    );
  });
});

describe('createDriveAuthorizationLog', () => {
  it('writes a state event when the sign-in changes, not on every render', () => {
    const { events, log } = setup();

    log.note(authorized());
    log.note(authorized());
    log.note(authorized({ scope: WRITE_SCOPE }));
    log.note({ scope: WRITE_SCOPE, status: 'expired' });

    assert.deepEqual(
      events.map(({ area, event, data }) => [
        area,
        event,
        (data as { status: string; canWrite: boolean }).status,
        (data as { canWrite: boolean }).canWrite,
      ]),
      [
        ['drive-auth', 'state', 'authorized', false],
        ['drive-auth', 'state', 'authorized', true],
        ['drive-auth', 'state', 'expired', false],
      ],
    );
  });

  it('answers the header with the latest session, or nothing before one', () => {
    const { log } = setup();

    assert.equal(log.describe(), null);
    log.note(authorized());
    assert.equal(log.describe()?.status, 'authorized');
  });

  it('writes the steps of a sign-in under the same area', () => {
    const { events, log } = setup();

    log.step('sign-in-started');
    log.step('sign-in-failed', { error: 'popup closed' });

    assert.deepEqual(events, [
      { area: 'drive-auth', event: 'sign-in-started', data: undefined },
      {
        area: 'drive-auth',
        event: 'sign-in-failed',
        data: { error: 'popup closed' },
      },
    ]);
  });
});
