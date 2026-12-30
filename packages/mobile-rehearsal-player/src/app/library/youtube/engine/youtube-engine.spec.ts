import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createYouTubeEngine,
  snapYouTubeRate,
  YOUTUBE_AUTOPLAY_WAIT_MS,
  YOUTUBE_LOOP_POLL_MS,
  YOUTUBE_PLAYER_STATE,
} from './youtube-engine';
import {
  createFakeYouTubePlayer,
  createManualTimers,
} from './youtube-engine-test-fakes';

const setup = (durationSeconds = 120) => {
  const fake = createFakeYouTubePlayer(durationSeconds);
  const clock = createManualTimers();
  const engine = createYouTubeEngine({
    player: fake.player,
    videoId: 'dQw4w9WgXcQ',
    durationMs: 90000,
    timers: clock.timers,
  });

  return { ...fake, ...clock, engine };
};

describe('snapYouTubeRate', () => {
  it('picks the nearest rate YouTube offers', () => {
    const rates = [0.25, 0.5, 0.75, 1, 1.25, 1.5];

    assert.equal(snapYouTubeRate(0.8, rates), 0.75);
    assert.equal(snapYouTubeRate(1.1, rates), 1);
    assert.equal(snapYouTubeRate(3, rates), 1.5);
    assert.equal(snapYouTubeRate(0.9, []), 1);
  });
});

describe('createYouTubeEngine', () => {
  it('follows the player into playing, paused and ended', () => {
    const { engine, calls, setPlayerState } = setup();
    const states: string[] = [];

    engine.subscribe(() => states.push(engine.getState()));
    engine.play();
    setPlayerState(YOUTUBE_PLAYER_STATE.playing);
    engine.handlePlayerState(YOUTUBE_PLAYER_STATE.playing);
    engine.handlePlayerState(YOUTUBE_PLAYER_STATE.buffering);
    engine.pause();
    engine.handlePlayerState(YOUTUBE_PLAYER_STATE.ended);

    assert.deepEqual(calls.slice(0, 2), ['play', 'pause']);
    assert.deepEqual(states, ['playing', 'paused', 'ended']);
  });

  it('says at once that a tap is needed when the browser blocks the play', () => {
    const { engine } = setup();

    engine.handleAutoplayBlocked();
    assert.equal(engine.getIssue(), null);

    engine.play();
    engine.handleAutoplayBlocked();
    assert.deepEqual(engine.getIssue(), { kind: 'tap-to-play' });
  });

  it('reports the speed YouTube plays: the nearest offered, then what it says', () => {
    const { engine } = setup();
    let notified = 0;

    engine.subscribe(() => {
      notified += 1;
    });
    engine.setRate(0.8);
    assert.equal(engine.getRate(), 0.75);

    // YouTube's own menu, or a later change, reports a new rate.
    engine.handlePlaybackRateChange(1.25);
    engine.handlePlaybackRateChange(1.25);
    engine.handlePlaybackRateChange(0);

    assert.equal(engine.getRate(), 1.25);
    assert.equal(notified, 2);
  });

  it('reports the position, the video length and the saved one until known', () => {
    const { engine, setTime } = setup(0);

    setTime(12.5);

    assert.equal(engine.getPositionMs(), 12500);
    assert.equal(engine.durationMs, 90000);
    assert.equal(setup(200).engine.durationMs, 200000);
  });

  it('seeks in seconds, within the video, and leaves the end', () => {
    const { engine, calls } = setup();

    engine.handlePlayerState(YOUTUBE_PLAYER_STATE.ended);
    engine.seek(500000);
    engine.seek(-10);

    assert.deepEqual(calls, ['seek 120', 'seek 0']);
    assert.equal(engine.getState(), 'paused');
  });

  it('snaps the speed and sets the volume out of 100', () => {
    const { engine, calls } = setup();

    engine.setRate(0.8);
    engine.setVolume(0.42);
    engine.setPitchSemitones(3);
    engine.setStemGains({ a: 0 });

    assert.deepEqual(calls, ['rate 0.75', 'volume 42']);
    assert.equal(engine.getRate(), 0.75);
    assert.equal(engine.getVolume(), 0.42);
  });

  it('wraps a loop near its end while playing, and after the video ends', () => {
    const { engine, calls, setTime, advance } = setup();

    engine.setLoop({ startMs: 10000, endMs: 20000 });
    engine.handlePlayerState(YOUTUBE_PLAYER_STATE.playing);
    setTime(15);
    advance(YOUTUBE_LOOP_POLL_MS);
    setTime(19.9);
    advance(YOUTUBE_LOOP_POLL_MS);
    engine.handlePlayerState(YOUTUBE_PLAYER_STATE.ended);

    assert.deepEqual(calls, ['seek 10', 'seek 10', 'play']);
    assert.deepEqual(engine.getLoop(), { startMs: 10000, endMs: 20000 });
    assert.equal(engine.getState(), 'playing');
  });

  it('stops polling when the loop is cleared or the video pauses', () => {
    const { engine, pendingCount } = setup();

    engine.setLoop({ startMs: 0, endMs: 5000 });
    engine.handlePlayerState(YOUTUBE_PLAYER_STATE.playing);
    assert.equal(pendingCount(), 1);

    engine.setLoop(null);
    assert.equal(pendingCount(), 0);

    engine.setLoop({ startMs: 0, endMs: 5000 });
    engine.handlePlayerState(YOUTUBE_PLAYER_STATE.paused);
    assert.equal(pendingCount(), 0);
  });

  it('asks for a tap when the browser does not let the video start', () => {
    const { engine, advance, setPlayerState } = setup();

    engine.play();
    advance(YOUTUBE_AUTOPLAY_WAIT_MS);
    assert.deepEqual(engine.getIssue(), { kind: 'tap-to-play' });

    setPlayerState(YOUTUBE_PLAYER_STATE.playing);
    engine.handlePlayerState(YOUTUBE_PLAYER_STATE.playing);
    assert.equal(engine.getIssue(), null);
  });

  it('does not ask for a tap when the video starts in time', () => {
    const { engine, advance, setPlayerState } = setup();

    engine.play();
    setPlayerState(YOUTUBE_PLAYER_STATE.buffering);
    advance(YOUTUBE_AUTOPLAY_WAIT_MS);

    assert.equal(engine.getIssue(), null);
  });

  it('marks the video unavailable on a player error and stops playing it', () => {
    const { engine, calls } = setup();

    engine.handlePlayerError(150);
    engine.play();

    assert.deepEqual(engine.getIssue(), {
      kind: 'unavailable',
      errorCode: 150,
    });
    assert.equal(engine.getState(), 'paused');
    assert.deepEqual(calls, []);
  });

  it('waits to play until the player can be seen', () => {
    const fake = createFakeYouTubePlayer();
    let shown = false;
    let asked = 0;
    const engine = createYouTubeEngine({
      player: fake.player,
      videoId: 'dQw4w9WgXcQ',
      timers: createManualTimers().timers,
      isPlayerShown: () => shown,
      onPlayWaitsForPlayer: () => {
        asked += 1;
      },
    });

    engine.play();
    assert.deepEqual(fake.calls, []);
    assert.equal(asked, 1);

    shown = true;
    engine.handlePlayerShown();
    engine.handlePlayerShown();
    assert.deepEqual(fake.calls, ['play']);
  });

  it('forgets a waiting play once paused', () => {
    const fake = createFakeYouTubePlayer();
    let shown = false;
    const engine = createYouTubeEngine({
      player: fake.player,
      videoId: 'dQw4w9WgXcQ',
      timers: createManualTimers().timers,
      isPlayerShown: () => shown,
    });

    engine.play();
    engine.pause();
    shown = true;
    engine.handlePlayerShown();

    assert.deepEqual(fake.calls, ['pause']);
  });

  it('destroys the player once and ignores calls after', () => {
    const { engine, calls } = setup();

    engine.dispose();
    engine.dispose();
    engine.play();
    engine.seek(1000);

    assert.deepEqual(calls, ['destroy']);
  });
});
