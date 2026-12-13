import type { ItemIntro } from '@org/audio-library-models';

/**
 * The `Intro` sheet's `Preview` (track-lead-in 4.3): the sheet asks for its
 * unsaved intro to be previewed, and the next start of that item plays the
 * last bar of its count into the music, then stops a few seconds in.
 */

/** How long the music plays after the count before the preview stops. */
export const INTRO_PREVIEW_MUSIC_MS = 4_000;

let pending: { itemId: string; intro: ItemIntro } | null = null;

export const requestIntroPreview = (itemId: string, intro: ItemIntro) => {
  pending = { itemId, intro };
};

/**
 * The intro to preview for the item starting now, if one was asked for. Any
 * start takes the request, so it never waits for a later one.
 */
export const takeIntroPreview = (itemId: string): ItemIntro | null => {
  const request = pending;

  pending = null;

  return request?.itemId === itemId ? request.intro : null;
};
