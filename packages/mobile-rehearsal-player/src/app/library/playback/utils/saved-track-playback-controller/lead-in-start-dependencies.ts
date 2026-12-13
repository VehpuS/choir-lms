import {
  ensureIntroPreferencesRestored,
  getIntroPreferences,
} from '../../../intro/intro-preferences';
import { getIntroLookup } from '../../../intro/lead-in/intro-lookup-store';
import { getLeadInPlayer } from '../../../intro/lead-in/lead-in-player-instance';
import { getPlaybackShapingSession } from '../../shaping';
import type { LeadInStartDependencies } from './lead-in-start';

/** The app's intros, `Play intros` setting, shaping and lead-in player. */
export const leadInStartDependencies: LeadInStartDependencies = {
  getIntroContext: () => {
    ensureIntroPreferencesRestored();

    return {
      lookup: getIntroLookup(),
      playIntros: getIntroPreferences().playIntros,
    };
  },
  getShaping: () => getPlaybackShapingSession().getState().effective,
  getLeadInPlayer,
};
