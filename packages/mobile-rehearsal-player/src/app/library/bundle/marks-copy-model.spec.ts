import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  describeMarksOutcome,
  describeShareMarksChoice,
} from './marks-copy-model';

describe('the share choice about marks', () => {
  it('says how many of each kind there are and who can read them', () => {
    assert.deepEqual(
      describeShareMarksChoice({ comments: 1, drawn: 4, files: 1, texts: 1 }),
      {
        title: 'Include my marks on sheet music',
        detail:
          'Marks on 1 score: 4 drawn, 1 text, 1 comment. Anyone with the file can read them.',
      },
    );
  });

  it('leaves out kinds there are none of', () => {
    assert.match(
      describeShareMarksChoice({ comments: 2, drawn: 0, files: 2, texts: 0 })
        ?.detail ?? '',
      /^Marks on 2 scores: 2 comments\. /,
    );
  });

  it('is not offered without marks', () => {
    assert.equal(
      describeShareMarksChoice({ comments: 0, drawn: 0, files: 0, texts: 0 }),
      null,
    );
  });
});

describe('the line about marks after an import', () => {
  it('says nothing when there were none or all were added', () => {
    assert.equal(describeMarksOutcome({ status: 'none' }), null);
    assert.equal(describeMarksOutcome({ status: 'done', leftOut: 0 }), null);
  });

  it('says why some or all are not here', () => {
    assert.match(
      describeMarksOutcome({ status: 'failed' }) ?? '',
      /couldn’t be saved/,
    );
    assert.match(
      describeMarksOutcome({ status: 'unsupported' }) ?? '',
      /can’t keep marks/,
    );
    assert.equal(
      describeMarksOutcome({ status: 'done', leftOut: 1 }),
      '1 mark didn’t fit: a score holds up to 2,000.',
    );
  });
});
