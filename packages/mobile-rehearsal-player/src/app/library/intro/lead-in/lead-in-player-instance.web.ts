import type { LeadInPlan } from '@org/audio-mixing';

import { getPlaybackAudioGraph } from '../../playback/audio-graph/playback-audio-graph';
import { isPageHidden } from '../../playback/utils/page-visibility';
import { createOrganVoice } from '../../piano/organ-voice';
import { loadPianoSample } from '../../piano/piano-sample-sources';
import type { PianoVoice } from '../../piano/piano-voice';
import { createSampledPianoVoice } from '../../piano/sampled-piano-voice';
import {
  playLeadInInBackground,
  type BackgroundLeadInElement,
} from './lead-in-background';
import { createLeadInFileCache } from './lead-in-file-cache';
import type { LeadInJoinEngine } from './lead-in-join';
import { createLeadInPlayer, type LeadInMediaElement } from './lead-in-player';
import { createLeadInTap, loadLeadInReference } from './lead-in-tap';
import {
  canRenderLeadInWav,
  renderLeadInWav,
  type OfflineLeadInContext,
} from './lead-in-wav';

type WebScope = {
  navigator?: {
    userAgent?: string;
    maxTouchPoints?: number;
    platform?: string;
  };
  window?: { rntp?: { getMediaElement?: () => LeadInMediaElement | null } };
  OfflineAudioContext?: new (
    channels: number,
    length: number,
    sampleRate: number,
  ) => OfflineLeadInContext;
  URL?: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>;
  Blob?: new (parts: Uint8Array[], options: { type: string }) => Blob;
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

const createVoice = (context: object, kind: string): PianoVoice =>
  kind === 'organ'
    ? createOrganVoice(context as never)
    : createSampledPianoVoice(context as never, {
        fallback: createOrganVoice(context as never),
        loadSample: loadPianoSample,
      });

/** Lead-ins rendered as files, for a start with the app in the background (7.3). */
const leadInFiles = createLeadInFileCache({
  render: (plan) => {
    const { OfflineAudioContext: Offline } = scope();

    if (!Offline || !canRenderLeadInWav(plan)) {
      return Promise.reject(new Error('This lead-in cannot be a file here.'));
    }

    return renderLeadInWav(plan, {
      createContext: (channels, length, sampleRate) =>
        new Offline(channels, length, sampleRate),
      voiceFor: (context, kind) => createVoice(context, kind),
    });
  },
  createUrl: (parts) => {
    const { Blob: BlobType, URL: Url } = scope();

    if (!BlobType || !Url) {
      throw new Error('No file addresses here.');
    }

    return Url.createObjectURL(new BlobType(parts, { type: 'audio/wav' }));
  },
  revokeUrl: (url) => {
    scope().URL?.revokeObjectURL(url);
  },
});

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
        voice = createVoice(context, kind);
        void voice.load();
        byKind.set(kind, voice);
      }

      return voice;
    },
    playInBackground: (request) =>
      playLeadInInBackground(request, {
        getElement: () =>
          (scope().window?.rntp?.getMediaElement?.() ??
            null) as BackgroundLeadInElement | null,
        fileUrlFor: leadInFiles.urlFor,
      }),
    createTap: (context, source) =>
      createLeadInTap(context as never, source as never),
    loadReference: (context, src, startSeconds) =>
      loadLeadInReference(context as never, src, startSeconds),
  });

  return player;
};

/**
 * Renders a lead-in file ahead (7.3), so a queue advance with the app in the
 * background can start it with no wait.
 */
export const prepareLeadInFile = (plan: LeadInPlan): void => {
  if (canRenderLeadInWav(plan)) {
    void leadInFiles.urlFor(plan);
  }
};

export const readyLeadInFile = (plan: LeadInPlan): string | null =>
  leadInFiles.readyUrl(plan);
