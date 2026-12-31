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
import {
  StickyHeaderHost,
  StickyHeaderProvider,
  StickyHeaderSlot,
} from './index';
import {
  createStickyHeaderStore,
  type StickyHeaderStore,
} from './sticky-header-store';

const Screen = ({
  name = '',
  showSlot = true,
  store,
}: {
  name?: string;
  showSlot?: boolean;
  store: StickyHeaderStore;
}) => (
  <StickyHeaderProvider value={store}>
    <StickyHeaderHost />
    {showSlot ? (
      <StickyHeaderSlot pinned={<Text>{`${name}Pinned header`}</Text>}>
        <Text>{`${name}Inline header`}</Text>
      </StickyHeaderSlot>
    ) : null}
  </StickyHeaderProvider>
);

const setPinned = (store: StickyHeaderStore, isPinned: boolean) => {
  act(() => {
    store.setPinned(isPinned);
  });
};

describe('StickyHeaderSlot and StickyHeaderHost', () => {
  afterEach(cleanup);

  it('shows the header in place until it pins, then only in the host', () => {
    const store = createStickyHeaderStore();

    render(<Screen store={store} />);

    assert.equal(hasRenderedText('Inline header'), true);
    assert.equal(hasRenderedText('Pinned header'), false);

    setPinned(store, true);

    assert.equal(hasRenderedText('Inline header'), false);
    assert.equal(hasRenderedText('Pinned header'), true);

    setPinned(store, false);

    assert.equal(hasRenderedText('Inline header'), true);
    assert.equal(hasRenderedText('Pinned header'), false);
  });

  it('pins the header itself, once, when no other form is given', () => {
    const store = createStickyHeaderStore();

    render(
      <StickyHeaderProvider value={store}>
        <StickyHeaderHost />
        <StickyHeaderSlot>
          <Text accessibilityLabel="Title row">Tracks</Text>
        </StickyHeaderSlot>
      </StickyHeaderProvider>,
    );
    setPinned(store, true);

    assert.equal(screen.getAllByLabelText('Title row').length, 1);
  });

  it('withdraws the pinned header when the slot unmounts', () => {
    const store = createStickyHeaderStore();
    const { rerender } = render(<Screen store={store} />);

    setPinned(store, true);
    assert.equal(hasRenderedText('Pinned header'), true);

    rerender(<Screen showSlot={false} store={store} />);

    assert.equal(hasRenderedText('Pinned header'), false);
    assert.equal(store.getSnapshot().isPinned, false);
    assert.equal(store.getMeasure(), null);
  });

  it('keeps the headers of two mounted screens apart', () => {
    const library = createStickyHeaderStore();
    const add = createStickyHeaderStore();

    render(
      <>
        <Screen name="Library " store={library} />
        <Screen name="Add " store={add} />
      </>,
    );
    setPinned(add, true);

    assert.equal(hasRenderedText('Add Pinned header'), true);
    assert.equal(hasRenderedText('Library Pinned header'), false);
    assert.equal(hasRenderedText('Library Inline header'), true);
  });

  it('leaves the header in the list where no screen pins it', () => {
    render(
      <StickyHeaderSlot>
        <Text>Inline header</Text>
      </StickyHeaderSlot>,
    );

    assert.equal(hasRenderedText('Inline header'), true);
  });
});
