import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  resolveDriveImportReviewLayout,
  SIDE_BY_SIDE_MIN_WIDTH,
} from './review-layout-model';

describe('resolveDriveImportReviewLayout', () => {
  it('keeps the details behind the summary bar on an upright phone or a narrow window', () => {
    for (const windowWidth of [390, SIDE_BY_SIDE_MIN_WIDTH - 1]) {
      assert.equal(
        resolveDriveImportReviewLayout({ layoutClass: 'compact', windowWidth }),
        'stacked',
      );
    }
  });

  it('opens them beside the folders on a wide window', () => {
    assert.equal(
      resolveDriveImportReviewLayout({
        layoutClass: 'compact',
        windowWidth: SIDE_BY_SIDE_MIN_WIDTH,
      }),
      'side-by-side',
    );
  });

  it('opens them beside the folders on a phone on its side', () => {
    assert.equal(
      resolveDriveImportReviewLayout({
        layoutClass: 'wide-short',
        windowWidth: 844,
      }),
      'side-by-side',
    );
  });
});
