import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildCommentMark } from '../marks/mark-test-fixtures';
import { barInView } from './bar-in-view';
import { createPdfCopySource } from './pdf-copy-source';

const source = createPdfCopySource({
  currentPage: () => 1,
  drawPage: () => ({ cancel: () => undefined, done: Promise.resolve(true) }),
  pageCount: 3,
  pageSize: () => ({ height: 800, width: 400 }),
});
const onPage = (page: number) =>
  buildCommentMark({ anchor: { kind: 'page', page }, at: [0.5, 1.5] });

describe('createPdfCopySource', () => {
  it('places a page’s own marks, in page widths both ways', () => {
    const [region] = source.regions(1, 1000);
    const mark = onPage(1);

    assert.deepEqual(region?.shareOf(mark), {});
    assert.equal(region?.shareOf(onPage(0)), null);
    assert.deepEqual(region?.places.toPixel(mark.anchor, mark.at), {
      x: 500,
      y: 1500,
    });
    assert.equal(region?.places.unitOf(mark.anchor), 2.5);
  });
});

describe('barInView', () => {
  const map = {
    anchorAt: () => ({ kind: 'staff', partId: 'P1', staff: 0 }) as const,
    toPoint: (_anchor: unknown, { x }: { x: number }): [number, number] => [
      1 + x / 100,
      0,
    ],
    width: 1000,
  };

  it('is the one in the middle, and the last of a short score', () => {
    assert.equal(barInView(map, { clientWidth: 400, scrollLeft: 300 }), 6);
    assert.equal(barInView(map, { clientWidth: 400, scrollLeft: 0 }), 3);
    assert.equal(barInView(map, { clientWidth: 4000, scrollLeft: 0 }), 11);
  });
});
