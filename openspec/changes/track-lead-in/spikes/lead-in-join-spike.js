/*
 * Spike 1.1 of `track-lead-in`: how tightly can a Web Audio lead-in hand over
 * to the media element?
 *
 * Run it in the console of the web app (local dev server or the Pages build)
 * after a track has loaded in the player once (press Play, then Pause). It
 * never touches the app's own element or graph: it plays a second `Audio`
 * element over the same blob, routed through `createMediaElementSource` into
 * its own `AudioContext`, so the clicks and the track share one clock and one
 * output latency. An AudioWorklet tap on the element's path reports the exact
 * context frame where the element's audio starts, so the join error is exact
 * to a sample with no microphone. Output goes through a gain of 0 (silent).
 *
 * Paste the file into the console, then:
 *
 *   const results = await window.leadInJoinSpike.run();
 *   console.table(results.summary);
 *
 * A full run takes about 6 minutes; `run({ trials: 3, rates: [1] })` is a
 * quick check. Keep the tab in front: a hidden tab throttles timers.
 *
 * Strategies (design Decision 3):
 *   A  scheduled play(): seek to the start point ahead of time, and a timer
 *      calls play() at beat − L, where L is the start-up latency learned in
 *      calibration. Timer jitter and start-up variance both land on the join.
 *   B  muted early start: a timer fires about LEAD_S before the beat; at that
 *      moment the seek position is computed from the context clock, so that
 *      the start point reaches the output on the beat (taking L into account),
 *      and a gain gate opens exactly on the beat. Timer jitter drops out; only
 *      the variance of the start-up latency remains.
 *
 * Conditions: playback rate 1, 0.7, 1.3; element cold (source just loaded)
 * or warm (it played a moment ago). The error is reported in ms: positive
 * means the music arrives after the beat.
 */
(() => {
  const RATES = [1, 0.7, 1.3];
  const CONDITIONS = ['cold', 'warm'];
  const STRATEGIES = ['A', 'B'];
  const CALIBRATION_TRIALS = 5;
  const TRIALS = 10;
  /** Where in the track each trial starts (s): inside the music, not silence. */
  const START_POSITIONS_S = [20, 45, 70, 95, 120];
  /** How far ahead of the beat each trial is set up. */
  const SETUP_LEAD_S = 1.2;
  /** How far ahead of the beat strategy B calls play(). */
  const EARLY_LEAD_S = 0.3;
  /** Anything louder than this in the tap counts as the element's audio. */
  const SILENCE_THRESHOLD = 1e-4;
  const SETTLE_MS = 250;
  /** Audio kept after the first sound (about 190 ms at 44.1 kHz). */
  const CAPTURE_FRAMES = 8192;
  /** How far from the expected file position each match is searched (s). */
  const MATCH_SEARCH_S = 0.15;
  /**
   * Short windows of the capture, each matched against the file on its own.
   * Time-stretched output (0.7×, 1.3×) is made of short copies of the source,
   * so a short window still matches; windows after the first skip the
   * stretcher's start-up. The median of their answers is used.
   */
  const MATCH_WINDOW_FRAMES = 1024;
  const MATCH_OFFSETS_FRAMES = [0, 1024, 2048, 4096, 6144];
  /** Windows that match worse than this are left out of the median. */
  const MIN_MATCH_SCORE = 0.6;

  const TAP_PROCESSOR = `
    class LeadInTap extends AudioWorkletProcessor {
      constructor() {
        super();
        this.armed = false;
        this.capture = null;
        this.port.onmessage = (event) => {
          if (event.data === 'arm') { this.armed = true; }
        };
      }
      process(inputs) {
        const channel = inputs[0] && inputs[0][0];
        if (!channel) { return true; }
        let from = 0;
        if (this.armed) {
          for (let i = 0; i < channel.length; i += 1) {
            if (Math.abs(channel[i]) > ${SILENCE_THRESHOLD}) {
              this.armed = false;
              this.capture = { frame: currentFrame + i, samples: new Float32Array(${CAPTURE_FRAMES}), length: 0 };
              from = i;
              break;
            }
          }
        }
        // Keep the audio after the first sound, to match it against the file.
        const capture = this.capture;
        if (capture) {
          const take = Math.min(channel.length - from, capture.samples.length - capture.length);
          capture.samples.set(channel.subarray(from, from + take), capture.length);
          capture.length += take;
          if (capture.length === capture.samples.length) {
            this.port.postMessage({ frame: capture.frame, samples: capture.samples });
            this.capture = null;
          }
        }
        return true;
      }
    }
    registerProcessor('lead-in-tap', LeadInTap);
  `;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const median = (values) => {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2;
  };
  const round = (value) => Math.round(value * 10) / 10;
  const describe = (errors) => {
    const abs = errors.map(Math.abs);
    return {
      n: errors.length,
      medianMs: round(median(errors)),
      minMs: round(Math.min(...errors)),
      maxMs: round(Math.max(...errors)),
      maxAbsMs: round(Math.max(...abs)),
      within20: `${abs.filter((v) => v <= 20).length}/${errors.length}`,
    };
  };

  const waitFor = (element, eventName) =>
    new Promise((resolve) =>
      element.addEventListener(eventName, resolve, { once: true }),
    );

  const getAppSourceUrl = () => {
    const appElement = window.rntp?.getMediaElement?.();
    const src = appElement?.currentSrc || appElement?.src;
    if (!src) {
      throw new Error('Load a track in the player first (Play, then Pause).');
    }
    appElement.pause();
    return src;
  };

  /** Safari may not fire `canplaythrough` for a blob until it plays. */
  const waitForReady = (element) =>
    element.readyState >= 3
      ? Promise.resolve()
      : Promise.race([
          waitFor(element, 'canplaythrough'),
          waitFor(element, 'canplay'),
        ]);

  /**
   * iOS Safari only starts an `AudioContext` and a media element from a user
   * gesture. Call this synchronously in a tap handler, then `run({ unlocked })`.
   */
  const unlock = () => {
    const context = new AudioContext({ latencyHint: 'interactive' });
    context.resume();
    const element = new Audio();
    element.src = getAppSourceUrl();
    element.muted = true;
    element.play().then(
      () => element.pause(),
      () => undefined,
    );
    return { context, element };
  };

  const setUp = async (unlocked) => {
    const src = getAppSourceUrl();
    const context =
      unlocked?.context ?? new AudioContext({ latencyHint: 'interactive' });
    await context.resume();

    const moduleUrl = URL.createObjectURL(
      new Blob([TAP_PROCESSOR], { type: 'text/javascript' }),
    );
    await context.audioWorklet.addModule(moduleUrl);
    URL.revokeObjectURL(moduleUrl);

    const element = unlocked?.element ?? new Audio();
    element.pause();
    element.muted = false;
    // An element's volume applies before `createMediaElementSource`, so a
    // muting patch on `play()` (used to keep the preview silent) must skip
    // this element, or the tap sees only zeros. The graph is silent anyway.
    element.leadInSpike = true;
    element.volume = 1;
    element.preservesPitch = true;
    if (element.src !== src) {
      element.src = src;
    }
    await waitForReady(element);

    const source = context.createMediaElementSource(element);
    const tap = new AudioWorkletNode(context, 'lead-in-tap');
    const gate = context.createGain();
    const silent = context.createGain();
    silent.gain.value = 0;

    source.connect(tap);
    source.connect(gate);
    tap.connect(silent);
    gate.connect(silent);
    silent.connect(context.destination);

    const click = context.createBuffer(1, 256, context.sampleRate);
    click.getChannelData(0).fill(0.5);

    // The file on the timeline the waveform and the trim handle use.
    const encoded = await (await fetch(src)).arrayBuffer();
    const reference = (await context.decodeAudioData(encoded)).getChannelData(
      0,
    );

    return { context, element, src, tap, gate, silent, click, reference };
  };

  const nextTapCapture = (tap) =>
    new Promise((resolve) => {
      tap.port.onmessage = (event) => resolve(event.data);
      tap.port.postMessage('arm');
    });

  /**
   * Finds where in the decoded file a window of the captured audio comes
   * from, near the file position it is expected at.
   */
  const matchWindow = (
    reference,
    window,
    expectedS,
    sampleRate,
    searchS = MATCH_SEARCH_S,
  ) => {
    const expected = Math.round(expectedS * sampleRate);
    const search = Math.round(searchS * sampleRate);
    let windowEnergy = 0;
    for (let i = 0; i < window.length; i += 1) {
      windowEnergy += window[i] * window[i];
    }

    let best = { lag: 0, score: -Infinity };
    for (let lag = -search; lag <= search; lag += 1) {
      const start = expected + lag;
      if (start < 0 || start + window.length > reference.length) {
        continue;
      }
      let dot = 0;
      let energy = 0;
      for (let i = 0; i < window.length; i += 1) {
        const value = reference[start + i];
        dot += value * window[i];
        energy += value * value;
      }
      const score = dot / Math.sqrt(energy * windowEnergy || 1);
      if (score > best.score) {
        best = { lag, score };
      }
    }

    return { positionS: (expected + best.lag) / sampleRate, score: best.score };
  };

  /**
   * When the start point (on the decoded file's timeline) reached the output,
   * from several windows of the capture. Also reports how far the element's
   * first sound was from the position it was asked to play.
   */
  const locateStartPoint = (rig, capture, { seekS, startS, rate, searchS }) => {
    const { reference, context } = rig;
    const sampleRate = context.sampleRate;
    const estimates = MATCH_OFFSETS_FRAMES.map((offset) => {
      const window = capture.samples.subarray(
        offset,
        offset + MATCH_WINDOW_FRAMES,
      );
      const expectedS = seekS + (offset / sampleRate) * rate;
      const { positionS, score } = matchWindow(
        reference,
        window,
        expectedS,
        sampleRate,
        searchS,
      );
      const frameTime = (capture.frame + offset) / sampleRate;
      return {
        score,
        startPointTime: frameTime + (startS - positionS) / rate,
        firstSoundS: positionS - (offset / sampleRate) * rate,
      };
    });
    const good = estimates.filter((e) => e.score >= MIN_MATCH_SCORE);
    const used = good.length ? good : estimates;
    return {
      startPointTime: median(used.map((e) => e.startPointTime)),
      seekLagS: median(used.map((e) => e.firstSoundS)) - seekS,
      score: median(used.map((e) => e.score)),
      spreadMs:
        (Math.max(...used.map((e) => e.startPointTime)) -
          Math.min(...used.map((e) => e.startPointTime))) *
        1000,
    };
  };

  const prepareElement = async (rig, condition, rate) => {
    const { element } = rig;
    element.pause();
    if (condition === 'cold') {
      element.src = rig.src;
      await waitForReady(element);
    } else {
      // Play briefly so the decoder and the output path are running.
      element.playbackRate = rate;
      await element.play();
      await sleep(SETTLE_MS);
      element.pause();
    }
    element.playbackRate = rate;
    await sleep(SETTLE_MS);
  };

  const seek = async (element, positionS) => {
    element.currentTime = positionS;
    await waitFor(element, 'seeked');
  };

  /** One join: returns where the start point reached the output, relative to the beat. */
  const runTrial = async (
    rig,
    { strategy, condition, rate, latencyS, startS },
  ) => {
    const { context, element, tap, gate, silent, click } = rig;
    await prepareElement(rig, condition, rate);

    if (strategy === 'A') {
      await seek(element, startS);
    }

    const sampleRate = context.sampleRate;
    const beatTime = context.currentTime + SETUP_LEAD_S;
    const clickSource = context.createBufferSource();
    clickSource.buffer = click;
    clickSource.connect(silent);
    clickSource.start(beatTime);

    gate.gain.cancelScheduledValues(0);
    gate.gain.setValueAtTime(strategy === 'B' ? 0 : 1, context.currentTime);
    if (strategy === 'B') {
      gate.gain.setValueAtTime(1, beatTime);
    }

    const tapCapture = nextTapCapture(tap);
    const callLeadS = strategy === 'A' ? latencyS : EARLY_LEAD_S;
    const timerDelayMs = (beatTime - callLeadS - context.currentTime) * 1000;

    const call = await new Promise((resolve) => {
      setTimeout(
        () => {
          const callTime = context.currentTime;
          let seekS = startS;
          if (strategy === 'B') {
            // Seconds of output before the beat once the element is audible.
            const audibleLeadS = beatTime - callTime - latencyS;
            seekS = startS - audibleLeadS * rate;
            element.currentTime = seekS;
          }
          element.play().catch(() => undefined);
          resolve({ callTime, seekS });
        },
        Math.max(0, timerDelayMs),
      );
    });

    const capture = await Promise.race([
      tapCapture,
      sleep(4000).then(() => null),
    ]);
    await sleep(SETTLE_MS);
    element.pause();

    if (capture === null) {
      return { strategy, condition, rate, timedOut: true };
    }

    const firstTime = capture.frame / sampleRate;
    // Which file position the element really played: the seek can land off
    // the requested position, the element's timeline can be offset from the
    // decoded file's (MP3 encoder delay), and a time-stretched start ramps up.
    const match = locateStartPoint(rig, capture, {
      seekS: call.seekS,
      startS,
      rate,
    });

    return {
      strategy,
      condition,
      rate,
      startupLatencyMs: round((firstTime - call.callTime) * 1000),
      timerLateMs: round((call.callTime - (beatTime - callLeadS)) * 1000),
      seekLagMs: round(match.seekLagS * 1000),
      matchScore: Math.round(match.score * 100) / 100,
      matchSpreadMs: round(match.spreadMs),
      errorMs: round((match.startPointTime - beatTime) * 1000),
    };
  };

  const calibrate = async (rig, condition, rate) => {
    const latencies = [];
    for (let i = 0; i < CALIBRATION_TRIALS; i += 1) {
      const result = await runTrial(rig, {
        strategy: 'A',
        condition,
        rate,
        latencyS: 0,
        startS: START_POSITIONS_S[i % START_POSITIONS_S.length],
      });
      if (!result.timedOut) {
        // With no compensation, play() is called on the beat (plus the
        // timer's lateness), so the error is the delay from the call to the
        // requested position reaching the output: the value to compensate.
        latencies.push(result.errorMs - result.timerLateMs);
      }
    }
    if (latencies.length === 0) {
      throw new Error(
        'No audio reached the tap: is the element muted (volume 0)?',
      );
    }
    return median(latencies) / 1000;
  };

  const run = async ({ trials = TRIALS, rates = RATES, unlocked } = {}) => {
    const rig = await setUp(unlocked);
    const rows = [];
    const summary = [];

    try {
      for (const rate of rates) {
        for (const condition of CONDITIONS) {
          const latencyS = await calibrate(rig, condition, rate);
          for (const strategy of STRATEGIES) {
            const results = [];
            for (let i = 0; i < trials; i += 1) {
              results.push(
                await runTrial(rig, {
                  strategy,
                  condition,
                  rate,
                  latencyS,
                  startS: START_POSITIONS_S[i % START_POSITIONS_S.length],
                }),
              );
            }
            rows.push(...results);
            const ok = results.filter((r) => !r.timedOut);
            summary.push({
              strategy,
              condition,
              rate,
              learnedLatencyMs: round(latencyS * 1000),
              timedOut: results.length - ok.length,
              ...describe(ok.map((r) => r.errorMs)),
              startupMedianMs: round(median(ok.map((r) => r.startupLatencyMs))),
              timerLateMaxMs: round(Math.max(...ok.map((r) => r.timerLateMs))),
              seekLagMs: ok.map((r) => r.seekLagMs).join(' '),
              matchScoreMin: Math.min(...ok.map((r) => r.matchScore)),
              matchSpreadMaxMs: round(
                Math.max(...ok.map((r) => r.matchSpreadMs)),
              ),
            });
          }
        }
      }
    } finally {
      rig.element.pause();
      await rig.context.close();
    }

    return {
      userAgent: navigator.userAgent,
      sampleRate: rig.context.sampleRate,
      baseLatencyMs: round((rig.context.baseLatency ?? 0) * 1000),
      outputLatencyMs: round((rig.context.outputLatency ?? 0) * 1000),
      summary,
      rows,
    };
  };

  window.leadInJoinSpike = {
    run,
    runTrial,
    setUp,
    unlock,
    // Shared with `lead-in-join-closed-loop.js` (strategy C).
    calibrate,
    prepareElement,
    nextTapCapture,
    locateStartPoint,
    helpers: { sleep, median, round, describe },
    START_POSITIONS_S,
  };
})();
