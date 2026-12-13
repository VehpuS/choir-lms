import { debugLogId } from '../../../components/debug-log/debug-log-core';
import type { PlayableItem } from '@org/audio-library-models';

import type { CompositeEngine } from '../../composite/engine/composite-engine';
import type { ActiveEngineKind } from '../../composite/playback/active-composite';
import { isSavedTrackDownloadAbortError } from '../utils/saved-track-blob-download';

/**
 * Moves the track that is playing between the media element and the Web Audio
 * engine when the rule changes under it (clear-playback-while-listening design
 * Decision 4): a microphone opens or closes, or the Recording tool does. The
 * track continues from where it is, in the same playing or paused state.
 *
 * To the engine: the engine is built first, while the media element goes on
 * playing, and only then does the switch happen, so preparing a track costs no
 * silence. To the media element: the element loads at the engine's position.
 * One switch runs at a time, and each looks at the state as it is when its turn
 * comes, so quick changes settle on the last one.
 */

export type HandoverSnapshot = {
  isPlaying: boolean;
  positionSeconds: number;
};

export type ListeningHandoverDependencies = {
  getItem: () => PlayableItem | null;
  /** What the engine plays now; null when the media element is the player. */
  getEngineKind: () => ActiveEngineKind | null;
  /** The rule, for this item, as things are now. */
  wantsEngine: (item: PlayableItem) => boolean;
  /** A load owns the player: it applies the rule itself, and its numbers are not the track's. */
  isLoadInFlight: () => boolean;
  readSnapshot: () => Promise<HandoverSnapshot | null>;
  prepareEngine: (item: PlayableItem) => Promise<CompositeEngine>;
  playOnEngine: (
    item: PlayableItem,
    engine: CompositeEngine,
    snapshot: HandoverSnapshot,
  ) => Promise<void>;
  playOnElement: (
    item: PlayableItem,
    snapshot: HandoverSnapshot,
  ) => Promise<void>;
  /** The engine could not be built: the track goes on playing on the media element. */
  onStayedOnElement: (item: PlayableItem, error: unknown) => void;
  /** A switch that started and could not be finished. */
  onFailure: (item: PlayableItem, error: unknown) => void;
  /** For the debug log: each decision and step, with the item's id and what the rule said. */
  log?: (event: string, data: Record<string, unknown>) => void;
  now?: () => number;
};

export type ListeningHandover = {
  /** Brings the player in line with the rule. Resolves when this and earlier syncs are done. */
  sync: () => Promise<void>;
  /** Resolves when no switch is running. */
  whenSettled: () => Promise<void>;
};

/** The item's track as the debug log names it, matching the other events about it. */
const itemKey = (item: PlayableItem) => debugLogId(item.source?.id ?? item.id);

export const createListeningHandover = (
  dependencies: ListeningHandoverDependencies,
): ListeningHandover => {
  let queue: Promise<void> = Promise.resolve();
  const log = dependencies.log ?? (() => undefined);
  const now = dependencies.now ?? (() => Date.now());

  const isStillCurrent = (item: PlayableItem) =>
    dependencies.getItem()?.id === item.id && !dependencies.isLoadInFlight();

  const toEngine = async (item: PlayableItem) => {
    let engine: CompositeEngine;
    const startedAt = now();

    log('to-engine-preparing', { item: itemKey(item) });

    try {
      engine = await dependencies.prepareEngine(item);
    } catch (error) {
      // Superseded by a newer load, which applies the rule itself.
      if (!isSavedTrackDownloadAbortError(error)) {
        log('stayed-on-element', { item: itemKey(item), error });
        dependencies.onStayedOnElement(item, error);
      } else {
        log('to-engine-superseded', { item: itemKey(item) });
      }

      return;
    }

    log('to-engine-prepared', {
      item: itemKey(item),
      ms: now() - startedAt,
    });

    // Preparing can take seconds: only switch if nothing changed meanwhile.
    if (
      !isStillCurrent(item) ||
      !dependencies.wantsEngine(item) ||
      dependencies.getEngineKind() !== null
    ) {
      log('to-engine-dropped', {
        item: itemKey(item),
        isCurrent: isStillCurrent(item),
        wantsEngine: dependencies.wantsEngine(item),
        engine: dependencies.getEngineKind(),
      });
      engine.dispose();

      return;
    }

    const snapshot = await dependencies.readSnapshot();

    if (!snapshot) {
      log('to-engine-dropped', {
        item: itemKey(item),
        reason: 'no-snapshot',
      });
      engine.dispose();

      return;
    }

    log('to-engine-switching', { item: itemKey(item), ...snapshot });
    await dependencies.playOnEngine(item, engine, snapshot);
    log('to-engine-switched', { item: itemKey(item) });
  };

  const toElement = async (item: PlayableItem) => {
    const snapshot = await dependencies.readSnapshot();

    if (snapshot) {
      log('to-element-switching', { item: itemKey(item), ...snapshot });
      await dependencies.playOnElement(item, snapshot);
      log('to-element-switched', { item: itemKey(item) });
    }
  };

  const run = async () => {
    const item = dependencies.getItem();

    if (!item || dependencies.isLoadInFlight()) {
      return;
    }

    const kind = dependencies.getEngineKind();
    const wantsEngine = dependencies.wantsEngine(item);

    log('sync', { item: itemKey(item), engine: kind, wantsEngine });

    try {
      if (wantsEngine && kind === null) {
        await toEngine(item);
      } else if (!wantsEngine && kind === 'track') {
        await toElement(item);
      }
    } catch (error) {
      // Superseded by a newer load, which applies the rule itself.
      if (!isSavedTrackDownloadAbortError(error)) {
        log('failed', { item: itemKey(item), error });
        dependencies.onFailure(item, error);
      }
    }
  };

  return {
    sync: () => {
      queue = queue.then(run);

      return queue;
    },
    whenSettled: () => queue,
  };
};

let appHandover: ListeningHandover | null = null;

/** The app's hand-over, registered by the playback controller. */
export const setAppListeningHandover = (handover: ListeningHandover | null) => {
  appHandover = handover;
};

/** Resolves once no switch between players is running (at once without a controller). */
export const whenListeningHandoverSettled = (): Promise<void> =>
  appHandover?.whenSettled() ?? Promise.resolve();
