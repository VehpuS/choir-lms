import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildCommentMark } from '../mark-test-fixtures.js';
import { createPageMarksMap } from '../placing/page-marks-map.js';
import { createMarkRing } from './mark-ring.js';

const setUp = (boxTop = 0) => {
  const box = { height: 2000, left: 0, width: 400 };
  const place = { top: boxTop };
  const host = {
    clientHeight: 300,
    clientWidth: 400,
    scrollLeft: 0,
    scrollTop: 0,
  };
  const ring = createMarkRing({
    getMap: () =>
      createPageMarksMap({
        boxes: [{ ...box, top: place.top }],
        height: 3000,
        width: 400,
      }),
    getMarks: () => [
      buildCommentMark({ at: [0.5, 2], id: 'far' }),
      buildCommentMark({ at: [0.5, 0.25], id: 'near' }),
    ],
    host,
    onChange: () => undefined,
    requestFrame: (run) => run(),
  });

  return { host, place, ring };
};

describe('createMarkRing', () => {
  it('scrolls a mark that is out of view to the middle', () => {
    const { host, ring } = setUp();

    ring.pointOut('far');
    assert.equal(ring.id(), 'far');
    assert.equal(host.scrollTop, 800 - 150);
    ring.dispose();
    assert.equal(ring.id(), undefined);
  });

  it('leaves the page where it is when the mark already shows', () => {
    const { host, ring } = setUp();

    ring.pointOut('near');
    assert.equal(host.scrollTop, 0);
    ring.dispose();
  });

  it('follows the mark when the document is laid out again', () => {
    const { host, place, ring } = setUp();

    ring.pointOut('far');
    place.top = 1000;
    ring.follow();
    assert.equal(host.scrollTop, 1800 - 150);
    ring.dispose();
    place.top = 0;
    ring.follow();
    assert.equal(host.scrollTop, 1800 - 150);
  });
});
