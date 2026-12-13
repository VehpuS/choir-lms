import { getPlaybackAudioGraph } from '../../playback/audio-graph/playback-audio-graph';
import { isPageHidden } from '../../playback/utils/page-visibility';
import { createOrganVoice } from '../../piano/organ-voice';
import { loadPianoSample } from '../../piano/piano-sample-sources';
import type { PianoVoice } from '../../piano/piano-voice';
import { createSampledPianoVoice } from '../../piano/sampled-piano-voice';
import type { LeadInJoinEngine } from './lead-in-join';
import { createLeadInPlayer, type LeadInMediaElement } from './lead-in-player';
import { createLeadInTap, loadLeadInReference } from './lead-in-tap';

type WebScope = {
  navigator?: {
    userAgent?: string;
    maxTouchPoints?: number;
    platform?: string;
  };
  window?: { rntp?: { getMediaElement?: () => LeadInMediaElement | null } };
};

const scope = () => globalThis as unknown as WebScope;

/**
 * Every browser on iOS and iPadOS is WebKit; on the Mac, Safari is. Any
 * other engine takes the Chromium path (design, "Decided after spike 1.1").
 */
export const detectLeadInEngine = (navigator: WebScope['navigator']) => {
  const agent = navigator?.userAgent ?? '';
  const isIos =
    /iPad|iPhone|iPod/.test(agent) ||
    (navigator?.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1);
  const isSafari =
    agent.includes('Safari') &&
    !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/.test(agent);

  return isIos || isSafari ? 'webkit' : 'chromium';
};

// One voice of each kind per context, as the piano keeps its own.
const voices = new WeakMap<object, Map<string, PianoVoice>>();

let player: ReturnType<typeof createLeadInPlayer> | null = null;

/** The page's lead-in player. */
export const getLeadInPlayer = (): ReturnType<
  typeof createLeadInPlayer
> | null => {
  player ??= createLeadInPlayer({
    getGraph: getPlaybackAudioGraph,
    getElement: () => scope().window?.rntp?.getMediaElement?.() ?? null,
    getEngine: (): LeadInJoinEngine => detectLeadInEngine(scope().navigator),
    isPageHidden,
    voiceFor: (context, kind) => {
      let byKind = voices.get(context);

      if (!byKind) {
        byKind = new Map();
        voices.set(context, byKind);
      }

      let voice = byKind.get(kind);

      if (!voice) {
        voice =
          kind === 'organ'
            ? createOrganVoice(context)
            : createSampledPianoVoice(context, {
                fallback: createOrganVoice(context),
                loadSample: loadPianoSample,
              });
        void voice.load();
        byKind.set(kind, voice);
      }

      return voice;
    },
    createTap: (context, source) =>
      createLeadInTap(context as never, source as never),
    loadReference: (context, src, startSeconds) =>
      loadLeadInReference(context as never, src, startSeconds),
  });

  return player;
};
