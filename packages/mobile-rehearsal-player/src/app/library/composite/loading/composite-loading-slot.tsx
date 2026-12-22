import type { ReactNode } from 'react';

import type { CompositeTrack } from '@org/audio-library-models';

import { useComposites } from '../store/composite-store-instance';
import { CompositeLoadingPanel } from './composite-loading-panel';
import {
  useCompositeLoadState,
  type CompositeLoadState,
} from './composite-load-state';

type CompositeLoadingSlotViewProps = {
  children: ReactNode;
  composite: Pick<CompositeTrack, 'id' | 'stems'> | undefined;
  loadState: CompositeLoadState | null;
};

/** The loading progress while this composite loads, and what it stands in for otherwise. */
export const CompositeLoadingSlotView = ({
  children,
  composite,
  loadState,
}: CompositeLoadingSlotViewProps) => {
  if (!composite || loadState?.compositeId !== composite.id) {
    return children;
  }

  return (
    <CompositeLoadingPanel
      names={new Map(composite.stems.map((stem) => [stem.id, stem.name]))}
      state={loadState}
    />
  );
};

/**
 * Stands in for the waveform while this composite loads, as in the design
 * mock: the loading progress sits between the title and the transport, and
 * the Mix panel waits until every stem is ready.
 */
export const CompositeLoadingSlot = ({
  children,
  compositeId,
}: {
  children: ReactNode;
  compositeId: string;
}) => {
  const loadState = useCompositeLoadState();
  const composite = useComposites().find((item) => item.id === compositeId);

  return (
    <CompositeLoadingSlotView composite={composite} loadState={loadState}>
      {children}
    </CompositeLoadingSlotView>
  );
};
