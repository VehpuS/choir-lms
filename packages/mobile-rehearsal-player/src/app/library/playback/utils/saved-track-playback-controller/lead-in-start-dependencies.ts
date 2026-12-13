import {
  ensureIntroPreferencesRestored,
  getIntroPreferences,
} from '../../../intro/intro-preferences';
import { getIntroLookup } from '../../../intro/lead-in/intro-lookup-store';
import { takeIntroPreview } from '../../../intro/lead-in/intro-preview';
import { getLeadInPlayer } from '../../../intro/lead-in/lead-in-player-instance';
import { getPlaybackShapingSession } from '../../shaping';
import type { LeadInStartDependencies } from './lead-in-start';

/**
 * The app's intros, `Play intros` setting, shaping, lead-in player and the
 * `Intro` sheet's preview request.
 */
export const leadInStartDependencies: LeadInStartDependencies = {
  getIntroContext: async () => {
    await ensureIntroPreferencesRestored();

    return {
      lookup: getIntroLookup(),
      playIntros: getIntroPreferences().playIntros,
    };
  },
  getShaping: () => getPlaybackShapingSession().getState().effective,
  getLeadInPlayer,
  takePreview: takeIntroPreview,
};
