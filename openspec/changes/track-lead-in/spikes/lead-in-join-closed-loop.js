/*
 * Spike 1.1 of `track-lead-in`, strategy C: a closed-loop join.
 *
 * Load `lead-in-join-spike.js` first (it sets up the routed element, the tap
 * and the matching against the decoded file), then paste this file and run:
 *
 *   const results = await window.leadInJoinClosedLoop.run();
 *   console.table(results.summary);
 *
 * Strategies A and B predict the element's start-up delay from calibration.
 * At 0.7× and 1.3× that delay depends on the start position (spike notes),
 * so it cannot be predicted. C measures instead: the element starts early
 * behind a closed gain gate, the tap captures what it plays, the capture is
 * matched against the file to learn when the start point will reach the
 * output, and the error is corrected while the gate is still closed. The
 * loop repeats until the predicted error is within TOLERANCE_S or time runs
 * out. A last capture after the gate opens measures the real result.
 *
 * Two corrections are compared:
 *   seek  jump the element by the error (a new seek, with its own start-up)
 *   rate  play faster or slower for a moment, then back to the item's rate
 *         (inaudible behind the gate; a rate change re-initialises the
 *         browser's time-stretcher, which the next round measures)
 *
 * Takes about 4 minutes; keep the tab in front.
 */
(() => {
  const spike = window.leadInJoinSpike;
  if (!spike?.locateStartPoint) {
    throw new Error('Load lead-in-join-spike.js first.');
  }
  const { sleep, median, round, describe } = spike.helpers;

  const RATES = [1, 0.7, 1.3];
  const CORRECTIONS = ['seek', 'rate'];
  const TRIALS = 10;
  /** How far ahead of the beat each trial is set up. */
  const SETUP_LEAD_S = 2.4;
  /** How far ahead of the beat the element starts behind the gate. */
  const EARLY_LEAD_S = 1.5;
  /**
   * A predicted error this small is left alone. A nudge at 1× moves the rate
   * off 1, which engages the time-stretcher and itself shifted the start by
   * about 20 ms in the first run (with a 3 ms tolerance), so small errors
   * cost more to correct than to keep.
   */
  const TOLERANCE_S = 0.01;
  /** Below this much time before the beat, no further correction is tried. */
  const MIN_TIME_LEFT_S = 0.25;
  const MAX_ROUNDS = 4;
  /** The longest a rate nudge lasts, and how far it may move the rate. */
  const MAX_NUDGE_S = 0.5;
  const MAX_NUDGE_RATIO = 0.25;
  /** After the beat, wait this long before the confirming capture. */
  const CONFIRM_DELAY_S = 0.05;
  const CAPTURE_TIMEOUT_MS = 3000;
  const SETTLE_MS = 250;

  const waitUntilContextTime = async (context, time) => {
    while (context.currentTime < time) {
      await sleep(Math.max(1, (time - context.currentTime) * 1000 - 5));
    }
  };

  const capture = (rig) =>
    Promise.race([
      spike.nextTapCapture(rig.tap),
      sleep(CAPTURE_TIMEOUT_MS).then(() => null),
    ]);

  /**
   * Matches a capture against the file, near where the model says the
   * element is: the start point reaches the output at `arrivalTime`, and the
   * content moves at `rate` file seconds per context second.
   */
  const measure = (rig, captured, { arrivalTime, startS, rate }) => {
    const captureTime = captured.frame / rig.context.sampleRate;
    const anchorS = startS - (arrivalTime - captureTime) * rate;
    return spike.locateStartPoint(rig, captured, {
      seekS: anchorS,
      startS,
      rate,
    });
  };

  const runTrial = async (rig, { correction, rate, latencyS, startS }) => {
    const { context, element, gate, silent, click } = rig;
    await spike.prepareElement(rig, 'warm', rate);

    const beatTime = context.currentTime + SETUP_LEAD_S;
    const clickSource = context.createBufferSource();
    clickSource.buffer = click;
    clickSource.connect(silent);
    clickSource.start(beatTime);
    gate.gain.cancelScheduledValues(0);
    gate.gain.setValueAtTime(0, context.currentTime);
    gate.gain.setValueAtTime(1, beatTime);

    await waitUntilContextTime(context, beatTime - EARLY_LEAD_S);
    const callTime = context.currentTime;
    const seekS = startS - (beatTime - callTime - latencyS) * rate;
    element.currentTime = seekS;
    element.play().catch(() => undefined);

    // The model: when the start point will reach the output.
    let arrivalTime = callTime + latencyS + (startS - seekS) / rate;
    const predictedMs = [];
    let firstMatch = true;

    for (let round_ = 0; round_ < MAX_ROUNDS; round_ += 1) {
      const captured = await capture(rig);
      if (!captured) {
        element.pause();
        return { correction, rate, timedOut: true };
      }
      const match = firstMatch
        ? spike.locateStartPoint(rig, captured, { seekS, startS, rate })
        : measure(rig, captured, { arrivalTime, startS, rate });
      firstMatch = false;
      arrivalTime = match.startPointTime;
      const errorS = arrivalTime - beatTime;
      predictedMs.push(round(errorS * 1000));

      const timeLeftS = beatTime - context.currentTime;
      if (Math.abs(errorS) < TOLERANCE_S || timeLeftS < MIN_TIME_LEFT_S) {
        break;
      }

      if (correction === 'seek') {
        // Late (positive error) means the content is behind: jump forward.
        element.currentTime = element.currentTime + errorS * rate;
        arrivalTime -= errorS;
      } else {
        const nudgeS = Math.min(timeLeftS - MIN_TIME_LEFT_S, MAX_NUDGE_S);
        const ratio = Math.max(
          -MAX_NUDGE_RATIO,
          Math.min(MAX_NUDGE_RATIO, errorS / nudgeS),
        );
        const start = context.currentTime;
        element.playbackRate = rate * (1 + ratio);
        await sleep(nudgeS * 1000);
        element.playbackRate = rate;
        // Content gained (in file seconds) while nudged, as context time saw it.
        const gainedS = rate * ratio * (context.currentTime - start);
        arrivalTime -= gainedS / rate;
      }
    }

    await waitUntilContextTime(context, beatTime + CONFIRM_DELAY_S);
    const confirming = await capture(rig);
    await sleep(SETTLE_MS);
    element.pause();
    if (!confirming) {
      return { correction, rate, timedOut: true };
    }
    const result = measure(rig, confirming, { arrivalTime, startS, rate });

    return {
      correction,
      rate,
      startS,
      rounds: predictedMs.length,
      predictedMs: predictedMs.join(' '),
      matchScore: Math.round(result.score * 100) / 100,
      errorMs: round((result.startPointTime - beatTime) * 1000),
    };
  };

  const run = async ({
    trials = TRIALS,
    rates = RATES,
    corrections = CORRECTIONS,
    unlocked,
  } = {}) => {
    const rig = await spike.setUp(unlocked);
    const rows = [];
    const summary = [];

    try {
      for (const rate of rates) {
        const latencyS = await spike.calibrate(rig, 'warm', rate);
        for (const correction of corrections) {
          const results = [];
          for (let i = 0; i < trials; i += 1) {
            const positions = spike.START_POSITIONS_S;
            results.push(
              await runTrial(rig, {
                correction,
                rate,
                latencyS,
                startS: positions[i % positions.length],
              }),
            );
          }
          rows.push(...results);
          const ok = results.filter((r) => !r.timedOut);
          summary.push({
            correction,
            rate,
            learnedLatencyMs: round(latencyS * 1000),
            timedOut: results.length - ok.length,
            ...describe(ok.map((r) => r.errorMs)),
            roundsMedian: median(ok.map((r) => r.rounds)),
            matchScoreMin: Math.min(...ok.map((r) => r.matchScore)),
          });
        }
      }
    } finally {
      rig.element.pause();
      await rig.context.close();
    }

    return { userAgent: navigator.userAgent, summary, rows };
  };

  window.leadInJoinClosedLoop = { run, runTrial };
})();
