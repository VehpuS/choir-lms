/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  resolveStickyHeaderPinned,
  resolveStickyHeaderSlotContentTop,
} from './sticky-header-model.js';

describe('sticky header model', () => {
  it('places the slot in content coordinates from window positions', () => {
    assert.equal(
      resolveStickyHeaderSlotContentTop({
        scrollOffsetY: 300,
        slotWindowY: -120,
        viewportWindowY: 80,
      }),
      100,
    );
    assert.equal(
      resolveStickyHeaderSlotContentTop({
        scrollOffsetY: 0,
        slotWindowY: 260,
        viewportWindowY: 80,
      }),
      180,
    );
  });

  it('pins only once the list scrolls past the slot top', () => {
    assert.equal(
      resolveStickyHeaderPinned({ scrollOffsetY: 99, slotContentTop: 100 }),
      false,
    );
    assert.equal(
      resolveStickyHeaderPinned({ scrollOffsetY: 100, slotContentTop: 100 }),
      false,
    );
    assert.equal(
      resolveStickyHeaderPinned({ scrollOffsetY: 101, slotContentTop: 100 }),
      true,
    );
  });

  it('keeps a header resting at the very top unpinned', () => {
    assert.equal(
      resolveStickyHeaderPinned({ scrollOffsetY: 0.3, slotContentTop: 0 }),
      false,
    );
  });

  it('never pins without a measured slot', () => {
    assert.equal(
      resolveStickyHeaderPinned({ scrollOffsetY: 5000, slotContentTop: null }),
      false,
    );
  });
});
