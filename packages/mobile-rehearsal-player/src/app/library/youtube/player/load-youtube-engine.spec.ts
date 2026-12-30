import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import {
  createYouTubeSource,
  type PlayableItem,
} from '@org/audio-library-models';

import type { BrowserElement } from './browser-dom';
import { createFakeYouTubePlayer } from '../engine/youtube-engine-test-fakes';
import { YOUTUBE_PLAYER_STATE } from '../engine/youtube-engine';
import type {
  YouTubeNamespace,
  YouTubePlayerConstructorOptions,
} from './youtube-iframe-api-types';
import {
  loadYouTubeEngine,
  resetSharedYouTubePlayer,
  YouTubeUnavailableError,
} from './load-youtube-engine';
import { placeYouTubePlayer } from './youtube-player-surface';

const item = (): PlayableItem => {
  const source = createYouTubeSource({
    videoId: 'dQw4w9WgXcQ',
    name: 'Original',
    durationMs: 90000,
  });

  return {
    id: source.id,
    kind: 'track',
    source,
    range: { startMs: 0, endMs: 90000 },
  } as PlayableItem;
};

const fakeApi = () => {
  const fake = createFakeYouTubePlayer();
  const built: YouTubePlayerConstructorOptions[] = [];
  const api: YouTubeNamespace = {
    Player: function Player(
      _element: unknown,
      options: YouTubePlayerConstructorOptions,
    ) {
      built.push(options);

      return fake.player;
    } as unknown as YouTubeNamespace['Player'],
  };

  return { api, built, fake };
};

const load = (
  api: YouTubeNamespace,
  readyTimeoutMs = 1000,
  playable: PlayableItem = item(),
) =>
  loadYouTubeEngine(playable, {
    loadApi: async () => api,
    createElement: () => ({}) as BrowserElement,
    origin: 'https://choir.example',
    readyTimeoutMs,
  });

describe('loadYouTubeEngine', () => {
  beforeEach(() => {
    resetSharedYouTubePlayer();
  });

  it('keeps one player for the session and cues the next video into it', async () => {
    const { api, built, fake } = fakeApi();
    const first = load(api);

    await Promise.resolve();
    await Promise.resolve();
    built[0]?.events?.onReady?.();

    const firstEngine = await first;
    const otherSource = createYouTubeSource({
      videoId: 'aqz-KE-bpKQ',
      name: 'Second',
      durationMs: 60000,
    });
    const secondEngine = await load(api, 1000, {
      ...item(),
      id: otherSource.id,
      source: otherSource,
    });

    assert.equal(built.length, 1);
    assert.equal(secondEngine.videoId, 'aqz-KE-bpKQ');
    assert.ok(fake.calls.includes('cue aqz-KE-bpKQ'));
    assert.equal(fake.calls.includes('destroy'), false);

    // The old engine no longer drives the player: disposing it stops nothing.
    const callsBefore = fake.calls.length;

    firstEngine.dispose();
    assert.equal(fake.calls.length, callsBefore);

    // An error on the cued video shows on the engine in charge.
    built[0]?.events?.onError?.({ data: 150 });
    assert.deepEqual(secondEngine.getIssue(), {
      kind: 'unavailable',
      errorCode: 150,
    });

    secondEngine.dispose();
    assert.equal(fake.calls.at(-1), 'pause');
    assert.equal(fake.calls.includes('destroy'), false);
  });

  it('builds the privacy-enhanced player for the video and resolves when ready', async () => {
    const { api, built } = fakeApi();
    const loading = load(api);

    await Promise.resolve();
    await Promise.resolve();
    built[0]?.events?.onReady?.();

    const engine = await loading;

    assert.equal(engine.videoId, 'dQw4w9WgXcQ');
    assert.equal(built[0]?.host, 'https://www.youtube-nocookie.com');
    assert.equal(built[0]?.videoId, 'dQw4w9WgXcQ');
    assert.equal(built[0]?.playerVars?.playsinline, 1);
    assert.equal(built[0]?.playerVars?.origin, 'https://choir.example');

    built[0]?.events?.onStateChange?.({ data: YOUTUBE_PLAYER_STATE.playing });
    assert.equal(engine.getState(), 'playing');
    engine.dispose();
  });

  it('rejects with the error code when the video cannot play', async () => {
    const { api, built, fake } = fakeApi();
    const loading = load(api);

    await Promise.resolve();
    await Promise.resolve();
    built[0]?.events?.onError?.({ data: 150 });

    await assert.rejects(loading, (error: unknown) => {
      assert.ok(error instanceof YouTubeUnavailableError);
      assert.equal(error.errorCode, 150);

      return true;
    });
    assert.deepEqual(fake.calls, ['destroy']);
  });

  it('plays on after scrolling back into view, but not after leaving the screen', async () => {
    const rect = { left: 0, top: 0, width: 320, height: 200 };

    try {
      placeYouTubePlayer(rect);

      const { api, built, fake } = fakeApi();
      const loading = load(api);

      await Promise.resolve();
      await Promise.resolve();
      built[0]?.events?.onReady?.();

      const engine = await loading;
      const plays = () => fake.calls.filter((call) => call === 'play').length;

      engine.play();
      placeYouTubePlayer(null, undefined, { isScrolledAway: true });
      assert.equal(fake.calls.at(-1), 'pause');
      placeYouTubePlayer(rect);
      assert.equal(plays(), 2);

      placeYouTubePlayer(null);
      placeYouTubePlayer(rect);
      assert.equal(plays(), 2);
      engine.dispose();
    } finally {
      placeYouTubePlayer(null);
    }
  });

  it('rejects when the player is never ready', async () => {
    const { api } = fakeApi();

    await assert.rejects(load(api, 5), /YouTube did not load/);
  });

  it('holds a play while the page is hidden, even if it hid during loading, and starts it when the page shows', async () => {
    const listeners: (() => void)[] = [];
    const page = {
      visibilityState: 'hidden',
      addEventListener: (_type: string, listener: () => void) => {
        listeners.push(listener);
      },
      removeEventListener: () => undefined,
    };
    const globals = globalThis as { document?: unknown };
    const previous = globals.document;

    globals.document = page;

    try {
      placeYouTubePlayer({ left: 0, top: 0, width: 320, height: 200 });

      const { api, built, fake } = fakeApi();
      const loading = load(api);

      await Promise.resolve();
      await Promise.resolve();
      built[0]?.events?.onReady?.();

      const engine = await loading;

      engine.play();
      assert.equal(fake.calls.includes('play'), false);

      page.visibilityState = 'visible';
      listeners.forEach((listener) => listener());
      assert.equal(fake.calls.includes('play'), true);
      engine.dispose();
    } finally {
      placeYouTubePlayer(null);
      globals.document = previous;
    }
  });
});
