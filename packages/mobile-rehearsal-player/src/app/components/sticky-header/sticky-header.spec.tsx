import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  act,
  cleanup,
  render,
  screen,
} from '@testing-library/react-native/pure';
import { Text } from 'react-native';

import { hasRenderedText } from '../../../test-support/rendered-text';
import { StickyHeaderHost, StickyHeaderSlot } from './index';
import { stickyHeaderStore } from './sticky-header-store';

const Screen = ({ showSlot = true }: { showSlot?: boolean }) => (
  <>
    <StickyHeaderHost />
    {showSlot ? (
      <StickyHeaderSlot pinned={<Text>Pinned header</Text>}>
        <Text>Inline header</Text>
      </StickyHeaderSlot>
    ) : null}
  </>
);

describe('StickyHeaderSlot and StickyHeaderHost', () => {
  afterEach(() => {
    cleanup();
    stickyHeaderStore.setPinned(false);
  });

  it('shows the header in place until it pins, then only in the host', () => {
    render(<Screen />);

    assert.equal(hasRenderedText('Inline header'), true);
    assert.equal(hasRenderedText('Pinned header'), false);

    act(() => {
      stickyHeaderStore.setPinned(true);
    });

    assert.equal(hasRenderedText('Inline header'), false);
    assert.equal(hasRenderedText('Pinned header'), true);

    act(() => {
      stickyHeaderStore.setPinned(false);
    });

    assert.equal(hasRenderedText('Inline header'), true);
    assert.equal(hasRenderedText('Pinned header'), false);
  });

  it('withdraws the pinned header when the slot unmounts', () => {
    const { rerender } = render(<Screen />);

    act(() => {
      stickyHeaderStore.setPinned(true);
    });
    assert.equal(hasRenderedText('Pinned header'), true);

    rerender(<Screen showSlot={false} />);

    assert.equal(hasRenderedText('Pinned header'), false);
    assert.equal(stickyHeaderStore.getSnapshot().isPinned, false);
    assert.equal(stickyHeaderStore.getMeasure(), null);
  });
});
