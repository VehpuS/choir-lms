import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ACCOUNT_MENU_RESERVED_HEIGHT,
  getAccountMenuMaxHeight,
} from './drive-session-menu-model';

describe('getAccountMenuMaxHeight', () => {
  it('keeps the compact card above the dock on a short phone', () => {
    assert.equal(
      getAccountMenuMaxHeight('compact', 553),
      553 - ACCOUNT_MENU_RESERVED_HEIGHT.compact,
    );
  });

  it('limits the wide-short card to the window below the header', () => {
    assert.equal(
      getAccountMenuMaxHeight('wide-short', 390),
      390 - ACCOUNT_MENU_RESERVED_HEIGHT['wide-short'],
    );
  });

  it('never goes negative in a very short window', () => {
    assert.equal(getAccountMenuMaxHeight('wide-short', 40), 0);
  });
});
