import type { PlayableItem } from '@org/audio-library-models';

import { createAbortError } from '../../playback/utils/saved-track-blob-download';
import type { CompositeEngine } from '../engine/composite-engine';
import {
  setActiveCompositeEngine,
  type ActiveEngineKind,
} from './active-composite';

const MS_PER_SECOND = 1000;

/** The slice of the wrapped player a composite load uses. */
export type CompositeLoadPlayer = {
  reset: () => Promise<unknown>;
};

export type LoadCompositeItemOptions = {
  item: PlayableItem;
  player: CompositeLoadPlayer;
  loadEngine: (item: PlayableItem) => Promise<CompositeEngine>;
  /** What the engine plays: a composite unless a single track is loaded onto it. */
  kind?: ActiveEngineKind;
  volume: number;
  initialPositionSeconds: number;
  shouldPlay: boolean;
  /** Applies the session speed and pitch to the new engine, before it plays. */
  applyShaping?: () => Promise<void>;
};

/**
 * The composite branch of `loadIntoPlayer` (design Decision 5). The player is
 * reset first, so the previous track releases its media element and blob URLs
 * (and a previous composite is cleared); the engine then becomes the active
 * player. A load that fails leaves nothing active, and one superseded by a
 * newer load rejects with the shared abort error.
 */
let engineLoadGeneration = 0;

/**
 * Cancels an engine load still in flight: when it finishes, its engine is
 * disposed and never becomes the player. Every load calls this first, of any
 * kind, so a slow YouTube player or composite cannot replace what the person
 * picked after it.
 */
export const supersedeEngineLoads = () => {
  engineLoadGeneration += 1;
};

export const loadCompositeItemIntoPlayer = async (
  options: LoadCompositeItemOptions,
): Promise<PlayableItem> => {
  supersedeEngineLoads();

  const generation = engineLoadGeneration;

  await options.player.reset();

  if (generation !== engineLoadGeneration) {
    throw createAbortError();
  }

  const engine = await options.loadEngine(options.item);

  if (generation !== engineLoadGeneration) {
    engine.dispose();
    throw createAbortError();
  }

  setActiveCompositeEngine(engine, options.kind);
  engine.setVolume(options.volume);
  await options.applyShaping?.();

  if (options.initialPositionSeconds > 0) {
    engine.seek(options.initialPositionSeconds * MS_PER_SECOND);
  }

  if (options.shouldPlay) {
    engine.play();
  }

  return options.item;
};
