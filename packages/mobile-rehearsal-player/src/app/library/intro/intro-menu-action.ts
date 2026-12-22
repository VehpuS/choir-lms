import type { OptionsMenuAction } from '../components/options-menu-sheet/model';
import {
  requestSavedItemAction,
  resolveLeadInLabel,
} from '../components/saved-item-menu/saved-item-requests';

/** What a Library menu needs to offer the `Intro` sheet for one item. */
export type IntroMenuState = {
  /** Whether the item has its own intro: `Edit lead-in`, else `Add lead-in`. */
  hasIntro: boolean;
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
      label: resolveLeadInLabel(intro.hasIntro),
      onPress: intro.onOpenIntro,
      tone: 'secondary',
    },
  ];
};

/** Menu state for a track (by source id) or a loop (by loop id). */
export const createIntroMenuState = (options: {
  hasIntro: boolean;
  id: string;
  kind: 'loop' | 'track';
}): IntroMenuState => ({
  hasIntro: options.hasIntro,
  onOpenIntro: () => {
    requestSavedItemAction({
      action: 'edit-intro',
      id: options.id,
      kind: options.kind,
    });
  },
});
