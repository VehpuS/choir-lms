import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright';

import {
  selectedBrowserName,
  unmetRequirement,
  type BrowserName,
} from './browser-choice';
import type { MockLibrary } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import type { MockStoredRecording } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';
import type { MockLyricsCandidate } from './mock-lyrics';
import type { DeviceProfile } from './device-profiles';
import type { MockDriveAccount } from './mock-drive-session';
import {
  openMockLibrarySession,
  type MockLibrarySession,
  type MockWebFile,
} from './mock-library-session';

export type ScenarioContext = {
  page: Page;
  session: MockLibrarySession;
  /** Saves `<outDir>/<name>.png`. */
  shot: (name: string) => Promise<void>;
  /** Records a passing step. */
  pass: (step: string) => void;
};

/**
 * Runs a scenario against a mock library: opens the session, hands the steps a
 * page, a screenshot helper and a pass recorder, and exits non-zero on any
 * failure (with a `failure.png`). Lets a scenario read as steps, and be run by
 * the `browser-test` target as an automated browser test.
 */
export const runScenario = async (options: {
  library: MockLibrary;
  /** The Google Drive account to sign in as; see `openMockLibrarySession`. */
  drive?: MockDriveAccount;
  /** Capture the audio output; see `openMockLibrarySession`. */
  audioTap?: boolean | { sampleRate?: number };
  /** Emulate a device; see `openMockLibrarySession`. */
  profile?: DeviceProfile;
  /** Lyrics lookup results; see `openMockLibrarySession`. */
  lyricsLookup?: MockLyricsCandidate[];
  /** Record the media elements the app plays; see `openMockLibrarySession`. */
  mediaProbe?: boolean;
  /** Recordings to seed; see `openMockLibrarySession`. */
  recordings?: MockStoredRecording[];
  /** Give the seeded recordings real audio; see `openMockLibrarySession`. */
  recordingsWithTone?: boolean;
  /** A fake microphone playing the choir stem; see `openMockLibrarySession`. */
  microphone?: boolean;
  /** See `openMockLibrarySession`: `'ask'` leaves the microphone choice unset. */
  microphoneChoice?: 'automatic' | 'ask';
  /** Pixel density for the session; see `openMockLibrarySession`. */
  deviceScaleFactor?: number;
  /** Window size in points, for example a landscape phone; see `openMockLibrarySession`. */
  viewport?: { height: number; width: number };
  /** Browsers the scenario needs (any of them); others skip it. Fake microphone and CPU throttling imply Chromium. */
  requires?: readonly BrowserName[];
  webFiles?: Record<string, MockWebFile>;
  steps: (context: ScenarioContext) => Promise<void>;
}) => {
  const skipReason = unmetRequirement({
    cpuThrottle: options.profile?.cpuThrottle,
    microphone: options.microphone,
    requires: options.requires,
  });

  if (skipReason) {
    console.log(`SKIP ${skipReason} (${selectedBrowserName()})`);

    return;
  }

  const outDir = process.argv[2] ?? 'browser-session-output';

  mkdirSync(outDir, { recursive: true });

  const session = await openMockLibrarySession({
    deviceScaleFactor: options.deviceScaleFactor,
    drive: options.drive,
    audioTap: options.audioTap,
    library: options.library,
    profile: options.profile,
    lyricsLookup: options.lyricsLookup,
    mediaProbe: options.mediaProbe,
    microphone: options.microphone,
    microphoneChoice: options.microphoneChoice,
    recordings: options.recordings,
    recordingsWithTone: options.recordingsWithTone,
    viewport: options.viewport,
    webFiles: options.webFiles,
  });
  const { page } = session;
  const results: string[] = [];
  const shot = async (name: string) => {
    await page.screenshot({ path: join(outDir, `${name}.png`) });
  };

  try {
    await options.steps({
      page,
      pass: (step) => results.push(`PASS ${step}`),
      session,
      shot,
    });
    // Offline guarantee: a request to an undeclared host fails the scenario.
    session.assertNoBlockedRequests();
    // The page's own policy: nothing the app does may be blocked by it.
    session.assertNoCspViolations();
  } catch (error) {
    await shot('failure');
    const consoleErrors = await session.saveFailureEvidence(outDir);

    results.push(
      `FAIL ${(error as Error).message.split('\n').slice(0, 5).join(' | ')}`,
    );

    if (consoleErrors) {
      results.push(`CONSOLE ${consoleErrors}`);
    }
    process.exitCode = 1;
  } finally {
    console.log(results.join('\n'));
    await session.close();
  }
};
