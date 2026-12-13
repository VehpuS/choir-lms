/*
 * Spike 1.1 of `track-lead-in`: an on-page runner for browsers without an
 * easy console (iOS Safari, the iOS Simulator, desktop Safari).
 *
 * Load after `lead-in-join-spike.js` and `lead-in-join-closed-loop.js` (for
 * example as temporary script tags in the app's `public/index.html`), then
 * open the app with `#lead-in-spike` at the end of the address. Play and
 * pause a track once, then tap a button. Each button needs its own tap: iOS
 * only starts audio from a gesture.
 *
 * - `A/B` and `C` run the two harnesses and print a compact summary.
 * - `Save log` downloads the full log and every result as JSON, for runs on a
 *   real device where only the panel's last lines are visible.
 * - `Lock test` plays three items in a row, each a two-bar count of clicks
 *   followed by 8 s of the routed track (a playlist advance with intros).
 *   Lock the screen after tapping it and unlock after about 40 s; the log
 *   shows whether the clicks and the track kept running while locked.
 *
 * The app's own player is muted (`muted`, since iOS ignores `volume`); the
 * harness output is silent except the lock test, which is audible on purpose.
 * In iOS 27 WebKit, muting the element before its first play broke loading;
 * there, add `-nomute` (`#lead-in-spike-nomute`) and turn the volume down.
 */
(() => {
  if (!location.hash.includes('lead-in-spike')) {
    return;
  }

  const spike = window.leadInJoinSpike;
  const closedLoop = window.leadInJoinClosedLoop;
  const LOCK_TEST_ITEMS = 3;
  const LOCK_TEST_BPM = 96;
  const LOCK_TEST_BEATS = 8;
  const LOCK_TEST_ITEM_S = 8;
  const LOCK_TEST_START_S = 20;
  const LOG_INTERVAL_MS = 500;
  const CLICK_GAIN = 0.3;
  const SAVE_URL_LIFETIME_MS = 10000;

  const originalPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function play(...args) {
    if (!this.leadInSpike && !location.hash.includes('nomute')) {
      this.muted = true;
      this.volume = 0;
    }
    return originalPlay.apply(this, args);
  };

  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;left:8px;right:8px;bottom:96px;z-index:99999;' +
    'background:#000c;color:#fff;font:11px/1.35 ui-monospace,monospace;' +
    'padding:8px;border-radius:8px;max-height:55vh;overflow:auto';
  const out = document.createElement('pre');
  out.style.cssText = 'white-space:pre-wrap;margin:6px 0 0';
  out.textContent = 'Play and pause a track, then tap a button.';
  // Every line, with its time, for `Save log`; the panel shows only the newest.
  const fullLog = [];
  const print = (line) => {
    fullLog.push({ t: Math.round(performance.now()), line: String(line) });
    out.textContent = `${out.textContent}\n${line}`
      .split('\n')
      .slice(-14)
      .join('\n');
    out.scrollTop = out.scrollHeight;
  };

  const short = (s, keys) => keys.map((k) => `${k}=${s[k]}`).join(' ');

  const button = (label, onTap) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.setAttribute('aria-label', `Spike: ${label}`);
    b.style.cssText = 'margin-right:6px;padding:6px 10px;font:12px system-ui';
    b.addEventListener('click', () => {
      let unlocked;
      try {
        unlocked = spike.unlock();
      } catch (error) {
        print(`error: ${error.message}`);
        return;
      }
      print(`--- ${label} started`);
      onTap(unlocked).then(
        () => print(`--- ${label} done`),
        (error) => print(`error: ${error.message}`),
      );
    });
    panel.appendChild(b);
  };

  button('A/B', async (unlocked) => {
    const r = await spike.run({ unlocked });
    print(
      `${r.userAgent}\nsr=${r.sampleRate} base=${r.baseLatencyMs} out=${r.outputLatencyMs}`,
    );
    r.summary.forEach((s) =>
      print(
        short(s, [
          'strategy',
          'condition',
          'rate',
          'learnedLatencyMs',
          'timedOut',
          'minMs',
          'maxMs',
          'within20',
        ]),
      ),
    );
    window.__leadInSpikeAB = r;
  });

  button('C', async (unlocked) => {
    const r = await closedLoop.run({ unlocked, corrections: ['rate'] });
    r.summary.forEach((s) =>
      print(
        short(s, [
          'correction',
          'rate',
          'learnedLatencyMs',
          'timedOut',
          'minMs',
          'maxMs',
          'within20',
          'roundsMedian',
        ]),
      ),
    );
    window.__leadInSpikeC = r;
  });

  button('Lock test', async (unlocked) => runLockTest(unlocked));

  /**
   * A playlist advance with intros, as on a locked phone: count, track,
   * count, track... The count is scheduled on the context ahead of time; the
   * track starts from a timer (strategy B without the closed loop), so a
   * suspended or throttled page shows up as a late or missing start.
   */
  const runLockTest = async ({ context, element }) => {
    await context.resume();
    element.pause();
    element.muted = false;
    element.leadInSpike = true;
    const source = context.createMediaElementSource(element);
    source.connect(context.destination);
    const click = context.createBuffer(1, 1024, context.sampleRate);
    const data = click.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = Math.sin(i / 4) * Math.exp(-i / 200) * CLICK_GAIN;
    }

    const log = [];
    const sample = () =>
      log.push({
        t: Math.round(performance.now()),
        ctx: Math.round(context.currentTime * 1000),
        state: context.state,
        el: Math.round(element.currentTime * 1000),
        paused: element.paused,
        hidden: document.visibilityState === 'hidden',
      });
    const sampler = setInterval(sample, LOG_INTERVAL_MS);
    const beatS = 60 / LOCK_TEST_BPM;
    const starts = [];

    try {
      for (let item = 0; item < LOCK_TEST_ITEMS; item += 1) {
        const countStart = context.currentTime + 0.1;
        for (let beat = 0; beat < LOCK_TEST_BEATS; beat += 1) {
          const s = context.createBufferSource();
          s.buffer = click;
          s.connect(context.destination);
          s.start(countStart + beat * beatS);
        }
        const musicTime = countStart + LOCK_TEST_BEATS * beatS;
        element.currentTime = LOCK_TEST_START_S;
        await new Promise((resolve) =>
          setTimeout(resolve, (musicTime - context.currentTime) * 1000),
        );
        const late = context.currentTime - musicTime;
        const played = await element.play().then(
          () => 'ok',
          (error) => error.name,
        );
        starts.push({ item, lateMs: Math.round(late * 1000), played });
        await new Promise((resolve) =>
          setTimeout(resolve, LOCK_TEST_ITEM_S * 1000),
        );
        element.pause();
      }
    } finally {
      clearInterval(sampler);
      element.pause();
    }

    starts.forEach((s) =>
      print(`item ${s.item}: start late ${s.lateMs} ms, play ${s.played}`),
    );
    const hidden = log.filter((l) => l.hidden);
    print(
      `samples ${log.length}, hidden ${hidden.length}, states ${[...new Set(log.map((l) => l.state))].join('/')}`,
    );
    // One line, so it fits the trimmed panel: how far the wall clock, the
    // context and the element moved while the page was hidden.
    let hiddenWall = 0,
      hiddenCtx = 0,
      hiddenEl = 0,
      gaps = 0;
    log.slice(1).forEach((l, i) => {
      const prev = log[i];
      if (l.hidden) {
        hiddenWall += l.t - prev.t;
        hiddenCtx += l.ctx - prev.ctx;
        hiddenEl += Math.max(0, l.el - prev.el);
      }
      if (Math.abs(l.t - prev.t - (l.ctx - prev.ctx)) > 200) gaps += 1;
    });
    print(
      `hidden: wall ${hiddenWall} ms, ctx +${hiddenCtx} ms, el +${hiddenEl} ms, gaps ${gaps}, hidden states ${[...new Set(hidden.map((l) => l.state))].join('/')}`,
    );
    window.__leadInSpikeLock = { starts, log };
  };

  // Errors are logged too, so a run on a device without a console can be
  // debugged from the saved file.
  addEventListener('error', (event) => print(`page error: ${event.message}`));
  addEventListener('unhandledrejection', (event) =>
    print(`unhandled rejection: ${event.reason?.message ?? event.reason}`),
  );

  /**
   * Downloads everything the runner knows as JSON: the full log, the results
   * of each run (including the lock test's 0.5 s samples) and the browser. On
   * an iPhone the file goes to Files › Downloads; share it from there.
   */
  const saveLog = () => {
    const dump = {
      savedAt: new Date().toISOString(),
      userAgent: navigator.userAgent,
      log: fullLog,
      ab: window.__leadInSpikeAB ?? null,
      c: window.__leadInSpikeC ?? null,
      lock: window.__leadInSpikeLock ?? null,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `lead-in-spike-${Date.now()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), SAVE_URL_LIFETIME_MS);
    print(`saved ${fullLog.length} log lines`);
  };
  const save = document.createElement('button');
  save.textContent = 'Save log';
  save.setAttribute('aria-label', 'Spike: Save log');
  save.style.cssText = 'margin-right:6px;padding:6px 10px;font:12px system-ui';
  save.addEventListener('click', saveLog);
  panel.appendChild(save);

  panel.appendChild(out);
  const mount = () => document.body.appendChild(panel);
  if (document.body) {
    mount();
  } else {
    addEventListener('DOMContentLoaded', mount);
  }
})();
