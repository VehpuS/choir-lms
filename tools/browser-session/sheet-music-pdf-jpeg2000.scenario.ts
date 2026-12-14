import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  buildMockPdfSheetMusic,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { openTrackMenu, waitForTrack } from './page-helpers';
import { runScenario } from './scenario-runner';

// Opens a PDF whose only content is a JPEG 2000 image, as scanned scores often
// are. pdf.js decodes JPEG 2000 only through its OpenJPEG WebAssembly module,
// which the app serves as one of its own assets; without it the page draws
// blank. Usage, after `nx run mobile-rehearsal-player:build-browser-test`:
//   npx tsx tools/browser-session/sheet-music-pdf-jpeg2000.scenario.ts <outDir>
const WAIT_MS = 15_000;
// One 400 x 300 pt page; the image's left half is a black block covering
// 150 x 150 pt of it (about 19%), the rest of the page is white.
const FIXTURE_PATH =
  'packages/mobile-rehearsal-player/src/test-support/fixtures/jpeg2000-image.pdf';
const SCORE_URL = 'https://mock-scores.test/scanned.pdf';
const SCORE_LABEL = 'Scanned score';
const TRACK_NAME = 'Alto Part';
// Well under the block's share of the page, and far above an undecoded page's.
const MIN_DARK_SHARE = 0.1;
const OPENJPEG_REQUEST = /\/openjpeg\.[0-9a-f]+\.wasm(\?|$)/;

void runScenario({
  library: {
    playlists: [],
    sources: [
      buildMockSource(TRACK_NAME, {
        sheetMusic: [buildMockPdfSheetMusic(SCORE_LABEL, SCORE_URL)],
      }),
    ],
  },
  steps: async ({ page, pass, shot }) => {
    const decoderRequests: string[] = [];

    page.on('request', (request) => {
      if (OPENJPEG_REQUEST.test(request.url())) {
        decoderRequests.push(request.url());
      }
    });

    await waitForTrack(page, TRACK_NAME);
    await openTrackMenu(page, TRACK_NAME);
    await page.getByText('Sheet music', { exact: true }).last().click();
    await page.getByText(SCORE_LABEL).first().waitFor({ timeout: WAIT_MS });

    // 1. Viewing the scan draws its image: the largest canvas (the page, not
    // a thumbnail) gets dark pixels where the black block sits.
    await page.getByText('View', { exact: true }).first().click();
    await page.locator('canvas').first().waitFor({ timeout: WAIT_MS });
    await page.waitForFunction(
      (minShare) => {
        const canvases = Array.from(document.querySelectorAll('canvas'));
        const largest = canvases.sort(
          (a, b) => b.width * b.height - a.width * a.height,
        )[0];
        const context = largest?.getContext('2d');

        if (!largest || !context || largest.width === 0) {
          return false;
        }

        const { data } = context.getImageData(
          0,
          0,
          largest.width,
          largest.height,
        );
        let dark = 0;

        for (let index = 0; index < data.length; index += 4) {
          if (
            data[index] < 64 &&
            data[index + 1] < 64 &&
            data[index + 2] < 64
          ) {
            dark += 1;
          }
        }

        return dark / (data.length / 4) >= minShare;
      },
      MIN_DARK_SHARE,
      { timeout: WAIT_MS },
    );
    await shot('1-jpeg2000-page-drawn');
    pass('A JPEG 2000 image in a PDF draws on the page canvas');

    // 2. The decoder came from the app itself, not from a CDN.
    const appOrigin = new URL(page.url()).origin;

    assert.ok(decoderRequests.length > 0, 'OpenJPEG module was not requested');
    assert.ok(
      decoderRequests.every((url) => new URL(url).origin === appOrigin),
      `OpenJPEG module came from elsewhere: ${decoderRequests.join(', ')}`,
    );
    pass("The OpenJPEG decoder is fetched from the app's own origin");
  },
  webFiles: {
    [SCORE_URL]: {
      body: readFileSync(FIXTURE_PATH),
      contentType: 'application/pdf',
    },
  },
});
