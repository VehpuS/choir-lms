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
  it('speaks only when they could not be saved', () => {
    assert.match(describeMarksOutcome('failed') ?? '', /couldn’t be saved/);
    assert.equal(describeMarksOutcome('done'), null);
    assert.equal(describeMarksOutcome('none'), null);
  });
});
