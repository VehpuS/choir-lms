import {
  getSourceCapabilities,
  type IntroLookup,
  type ItemIntro,
  type ItemStartKind,
  type PlayableItem,
} from '@org/audio-library-models';

import {
  cancelActiveLeadIn,
  claimLeadInStart,
  isLeadInClaimCurrent,
} from '../../../intro/lead-in/active-lead-in';
import { INTRO_PREVIEW_MUSIC_MS } from '../../../intro/lead-in/intro-preview';
import {
  resolveIntroPreviewLeadIn,
  resolveItemLeadIn,
} from '../../../intro/lead-in/item-lead-in';
import {
  playLeadInPlan,
  type GetLeadInPlayer,
} from '../../../intro/lead-in/play-lead-in-plan';

/**
 * Starts an item from its beginning, with its lead-in when this start plays
 * one (track-lead-in 3.2). The item is loaded; the track player is told
 * where to start, and either plays at once or is left for the lead-in to
 * start on the beat. A lead-in that is skipped before it starts (hidden
 * page, a context that won't run) starts the item as if it had none.
 */

export type ItemStartPlayer = {
  seekTo: (seconds: number) => Promise<unknown>;
  play: () => Promise<unknown>;
  pause: () => Promise<unknown>;
};

type IntroContext = { lookup: IntroLookup; playIntros: boolean };

export type LeadInStartDependencies = {
  /** May wait for the stored `Play intros` choice after a reload. */
  getIntroContext: () => Promise<IntroContext>;
  getShaping: () => { speedMultiplier: number; pitchSemitones: number };
  getLeadInPlayer: GetLeadInPlayer;
  /** The `Intro` sheet's preview asked for this item's start, if any (4.3). */
  takePreview?: (itemId: string) => ItemIntro | null;
  /** Wall-clock ms, and a timer, for stopping a preview. */
  now?: () => number;
  setTimeout?: (run: () => void, ms: number) => unknown;
};

export type ItemStart = {
  item: PlayableItem;
  kind: ItemStartKind;
  player: ItemStartPlayer;
  /** Where the item starts without its intro. */
  plainStartSeconds: number;
  /** Where the player is now, when known; a seek to it is skipped. */
  currentSeconds?: number;
};

/** Resolves `lead-in` when a lead-in will start the item. */
export const startItemFromBeginning = async (
  start: ItemStart,
  dependencies: LeadInStartDependencies,
): Promise<'lead-in' | 'plain'> => {
  const { item, kind, player } = start;
  const claim = claimLeadInStart();
  const shaping = dependencies.getShaping();
  const previewIntro = dependencies.takePreview?.(item.id) ?? null;
  // A YouTube track's intro cannot be timed against YouTube's player, so it
  // starts plainly (external-music-sources design 8).
  const canLeadIn = getSourceCapabilities(item.source).intro.supported;
  const leadIn = !canLeadIn
    ? null
    : previewIntro
      ? resolveIntroPreviewLeadIn({ item, intro: previewIntro, ...shaping })
      : resolveItemLeadIn({
          item,
          kind,
          ...(await dependencies.getIntroContext()),
          ...shaping,
        });
  const startSeconds = leadIn?.startSeconds ?? start.plainStartSeconds;
  const stopPreview = (musicAtMs: number) => {
    if (previewIntro) {
      stopPreviewLater(
        { claim, musicAtMs, player, startSeconds },
        dependencies,
      );
    }
  };

  if (startSeconds !== start.currentSeconds) {
    await player.seekTo(startSeconds);
  }

  const started = await playLeadInPlan({
    plan: leadIn?.plan ?? null,
    startSeconds,
    rate: shaping.speedMultiplier,
    player,
    claim,
    getLeadInPlayer: dependencies.getLeadInPlayer,
  });

  if (started.kind === 'lead-in') {
    stopPreview(started.entryAtMs);
    return 'lead-in';
  }

  // A lead-in stopped as it arrived leaves the item for whatever stopped it.
  if (isLeadInClaimCurrent(claim)) {
    stopPreview(now(dependencies));
  }

  return 'plain';
};

const now = (dependencies: LeadInStartDependencies) =>
  (dependencies.now ?? Date.now)();

/**
 * A preview stops a few seconds into the music and goes back to the start
 * point, unless the item was paused, sought or replaced first.
 */
const stopPreviewLater = (
  preview: {
    claim: number;
    musicAtMs: number;
    player: ItemStartPlayer;
    startSeconds: number;
  },
  dependencies: LeadInStartDependencies,
) => {
  const schedule = dependencies.setTimeout ?? setTimeout;
  const delayMs =
    Math.max(0, preview.musicAtMs - now(dependencies)) + INTRO_PREVIEW_MUSIC_MS;

  schedule(() => {
    if (!isLeadInClaimCurrent(preview.claim)) {
      return;
    }

    cancelActiveLeadIn();
    void preview.player
      .pause()
      .then(() => preview.player.seekTo(preview.startSeconds));
  }, delayMs);
};
