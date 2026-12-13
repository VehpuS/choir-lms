import type { OptionsMenuAction } from '../components/options-menu-sheet/model';
import {
  INTRO_LABEL,
  requestSavedItemAction,
} from '../components/saved-item-menu/saved-item-requests';

/** What a Library menu needs to offer the `Intro` sheet for one item. */
export type IntroMenuState = {
  onOpenIntro: () => void;
};

/** The `Intro` action of a saved track's or loop's menu (track-lead-in 4.1). */
export const resolveIntroMenuActions = (
  intro: IntroMenuState | undefined,
  idPrefix: string,
): OptionsMenuAction[] => {
  if (!intro) {
    return [];
  }

  return [
    {
      id: `${idPrefix}:intro`,
      label: INTRO_LABEL,
      onPress: intro.onOpenIntro,
      tone: 'secondary',
    },
  ];
};

/** Menu state for a track (by source id) or a loop (by loop id). */
export const createIntroMenuState = (options: {
  id: string;
  kind: 'loop' | 'track';
}): IntroMenuState => ({
  onOpenIntro: () => {
    requestSavedItemAction({
      action: 'edit-intro',
      id: options.id,
      kind: options.kind,
    });
  },
});
