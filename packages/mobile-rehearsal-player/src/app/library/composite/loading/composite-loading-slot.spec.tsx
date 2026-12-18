import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { Text } from 'react-native';
import { cleanup, render } from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../../test-support/rendered-text';
import { CompositeLoadingSlotView } from './composite-loading-slot';
import type { CompositeLoadState } from './composite-load-state';

const composite = {
  id: 'c1',
  stems: [
    { id: 's', name: 'Soprano' },
    { id: 'a', name: 'Alto' },
  ],
} as Parameters<typeof CompositeLoadingSlotView>[0]['composite'];

const loading = (compositeId: string): CompositeLoadState => ({
  compositeId,
  phase: 'loading',
  stems: [
    { stemId: 's', status: 'ready', fraction: 1 },
    { stemId: 'a', status: 'loading', fraction: 0 },
  ],
});

const renderSlot = (loadState: CompositeLoadState | null) =>
  render(
    <CompositeLoadingSlotView composite={composite} loadState={loadState}>
      <Text>Waveform</Text>
    </CompositeLoadingSlotView>,
  );

describe('CompositeLoadingSlotView', () => {
  afterEach(cleanup);

  it('shows the loading progress in place of the waveform while this composite loads', () => {
    renderSlot(loading('c1'));

    assert.ok(hasRenderedText('Loading stems · 1 of 2 ready'));
    assert.ok(hasRenderedText('Soprano'));
    assert.ok(!hasRenderedText('Waveform'));
  });

  it('shows the waveform once nothing loads', () => {
    renderSlot(null);

    assert.ok(hasRenderedText('Waveform'));
    assert.ok(!hasRenderedText('Loading stems · 1 of 2 ready'));
  });

  it('shows the waveform while another composite loads', () => {
    renderSlot(loading('c2'));

    assert.ok(hasRenderedText('Waveform'));
  });
});
