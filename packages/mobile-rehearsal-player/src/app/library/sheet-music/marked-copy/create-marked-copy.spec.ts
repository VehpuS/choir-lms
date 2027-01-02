import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { CommentRow } from '../marks/comments/comment-rows-model';
import { buildCommentMark } from '../marks/mark-test-fixtures';
import { openPdf } from '../renderers/pdfjs-loader';
import type { CopyContent } from './copy-pages';
import { createFakeSource, createFakeTools } from './copy-test-helpers';
import { createMarkedCopy, drawCopyPreview } from './create-marked-copy';

const onPage = (id: string, page: number) =>
  buildCommentMark({ anchor: { kind: 'page', page }, id });
const rowOf = (id: string, change: Partial<CommentRow> = {}): CommentRow => ({
  color: '#111111',
  detail: 'Page 1',
  id,
  text: `About ${id}`,
  ...change,
});
const contentWith = (change: Partial<CopyContent> = {}): CopyContent => ({
  comments: [rowOf('a'), rowOf('b')],
  hasComments: true,
  marks: [onPage('a', 0), onPage('b', 1)],
  source: createFakeSource(),
  ...change,
});
const wordsOf = (
  fake: ReturnType<typeof createFakeTools>['canvases'][number],
) =>
  fake.calls
    .filter(({ call }) => call === 'fillText')
    .map(({ values }) => values[0]);
const makePdf = async (
  content: CopyContent,
  extra: Partial<Parameters<typeof createMarkedCopy>[0]> = {},
) => {
  const { canvases, tools } = createFakeTools();
  const result = await createMarkedCopy({
    content,
    format: 'pdf',
    tools,
    ...extra,
  });

  return { canvases, result };
};

describe('createMarkedCopy', () => {
  it('makes a PDF of all pages and one of comments', async () => {
    const progress: string[] = [];
    const { canvases, result } = await makePdf(contentWith(), {
      onProgress: (done, total) => progress.push(`${done}/${total}`),
    });

    assert.ok(result.status === 'made');
    assert.equal(result.blob.type, 'application/pdf');

    const { doc, pages } = await openPdf(
      new Uint8Array(await result.blob.arrayBuffer()),
    );

    await doc.destroy();
    assert.deepEqual(
      pages.map(({ height, width }) => [width, height]),
      [
        [400, 800],
        [400, 800],
        [400, 800],
      ],
    );
    assert.deepEqual(canvases.map(wordsOf), [
      ['1'],
      ['2'],
      ['Comments', '1. Page 1', 'About a', '2. Page 1', 'About b'],
    ]);
    assert.deepEqual(progress, ['0/2', '1/2']);
    // Safari holds on to the pixels of a canvas that keeps its size.
    assert.ok(canvases.every(({ canvas }) => canvas.width === 0));
  });

  it('writes the comments under the last page’s music where they fit', async () => {
    const { canvases } = await makePdf(
      contentWith({ source: createFakeSource({ freeBelow: () => 0.5 }) }),
    );

    assert.deepEqual(
      canvases.map((canvas) => wordsOf(canvas).length),
      [1, 6],
    );
  });

  it('leaves comments out when asked, and those on hidden parts always', async () => {
    const without = await makePdf(contentWith({ hasComments: false }));

    assert.deepEqual(without.canvases.map(wordsOf), [[], []]);

    const { canvases } = await makePdf(
      contentWith({
        comments: [rowOf('a', { hiddenPartKey: 'alto' }), rowOf('b')],
      }),
    );

    assert.deepEqual(canvases.map(wordsOf).slice(0, 2), [[], ['1']]);
  });

  it('makes a picture of the page being read, with its own comments', async () => {
    const { canvases, tools } = createFakeTools();
    const result = await createMarkedCopy({
      content: contentWith({ source: createFakeSource({ currentPage: 1 }) }),
      format: 'png',
      tools,
    });

    assert.ok(result.status === 'made');
    assert.equal(result.blob.type, 'image/png');
    assert.deepEqual(canvases.map(wordsOf), [
      ['1'],
      ['Comments', '1. Page 1', 'About b'],
    ]);

    const [, height] = (await result.blob.text()).split('x').map(Number);

    assert.ok(height !== undefined && height > 2222);
  });

  it('writes the comments of very low pages on a page that holds them', async () => {
    const { canvases } = await makePdf(
      contentWith({
        source: createFakeSource({
          pageCount: 1,
          pageSize: () => ({ height: 20, width: 400 }),
        }),
      }),
    );

    assert.equal(wordsOf(canvases.at(-1) ?? assert.fail()).at(-1), 'About b');
  });

  it('stops between pages when cancelled', async () => {
    const signal = { aborted: false };
    const { canvases, result } = await makePdf(contentWith(), {
      onProgress: (done) => {
        signal.aborted = done === 1;
      },
      signal,
    });

    assert.equal(result.status, 'cancelled');
    assert.equal(canvases.length, 1);
  });

  it('saves nothing when a page can’t be drawn', async (context) => {
    context.mock.method(console, 'error', () => undefined);

    const { result } = await makePdf(
      contentWith({
        source: createFakeSource({ drawPage: async () => false }),
      }),
    );

    assert.deepEqual(result, { status: 'failed' });
  });
});

describe('drawCopyPreview', () => {
  const previewSizes = async (format: 'pdf' | 'png', content = contentWith()) =>
    (
      await drawCopyPreview({
        content,
        format,
        tools: createFakeTools().tools,
        width: 300,
      })
    ).map(({ height, width }) => [width, height]);

  it('shows the page and the page of comments, or the one picture', async () => {
    assert.deepEqual(await previewSizes('pdf'), [
      [300, 600],
      [300, 600],
    ]);
    assert.equal((await previewSizes('png')).length, 1);
    assert.equal(
      (await previewSizes('pdf', contentWith({ hasComments: false }))).length,
      1,
    );
  });

  it('keeps a picture with very many comments within what a phone can draw', async () => {
    const ids = Array.from({ length: 300 }, (_, index) => `c${index}`);
    const { canvases, tools } = createFakeTools();
    const [canvas] = await drawCopyPreview({
      content: contentWith({
        comments: ids.map((id) => rowOf(id)),
        marks: ids.map((id) => onPage(id, 0)),
      }),
      format: 'png',
      tools,
      width: 1600,
    });

    assert.ok(canvas && canvas.width * canvas.height <= 4000 ** 2);
    assert.equal(
      wordsOf(canvases.at(-1) ?? assert.fail()).at(-1),
      'About c299',
    );
  });
});
