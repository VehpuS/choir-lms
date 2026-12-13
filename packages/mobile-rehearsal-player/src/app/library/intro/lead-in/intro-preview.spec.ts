import type { ItemIntro } from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { requestIntroPreview, takeIntroPreview } from './intro-preview.js';

const intro: ItemIntro = { leadIn: { kind: 'silent', seconds: 2 } };

describe('intro preview requests', () => {
  it('gives the intro to the next start of that item, once', () => {
    requestIntroPreview('track:s1', intro);

    assert.equal(takeIntroPreview('track:s1'), intro);
    assert.equal(takeIntroPreview('track:s1'), null);
  });

  it('is dropped by the start of another item', () => {
    requestIntroPreview('track:s1', intro);

    assert.equal(takeIntroPreview('track:s2'), null);
    assert.equal(takeIntroPreview('track:s1'), null);
  });
});
