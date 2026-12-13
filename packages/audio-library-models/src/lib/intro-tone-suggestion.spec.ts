import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { suggestIntroTone } from './intro-tone-suggestion.ts';
import { extractPartFirstNotes } from './score-notes.ts';

type TestPart = { id: string; name: string; measures: readonly string[] };

const note = (step: string, octave: number, duration = 4, extra = '') =>
  `<note>${extra}<pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${duration}</duration><voice>1</voice></note>`;
const rest = (duration = 4) =>
  `<note><rest/><duration>${duration}</duration><voice>1</voice></note>`;

const score = (parts: readonly TestPart[]) => `<?xml version="1.0"?>
<score-partwise version="4.0">
  <part-list>${parts
    .map(
      ({ id, name }) =>
        `<score-part id="${id}"><part-name>${name}</part-name></score-part>`,
    )
    .join('')}</part-list>
  ${parts
    .map(
      ({ id, measures }) =>
        `<part id="${id}">${measures
          .map(
            (body, index) => `<measure number="${index + 1}">${body}</measure>`,
          )
          .join('')}</part>`,
    )
    .join('\n')}
</score-partwise>`;

const satb = score([
  { id: 'P1', name: 'Soprano', measures: [rest(16), note('E', 5)] },
  { id: 'P2', name: 'Alto', measures: [rest(8) + note('A', 3)] },
  { id: 'P3', name: 'Tenor', measures: [note('C', 4)] },
  { id: 'P4', name: 'Piano', measures: [note('C', 2)] },
]);

const A3 = 57;

describe('suggestIntroTone', () => {
  it('suggests the first note of the user’s part', () => {
    const suggestion = suggestIntroTone(satb, ['Alto']);

    assert.equal(suggestion?.midi, A3);
    assert.equal(suggestion?.part.name, 'Alto');
    assert.equal(suggestion?.fromPreferredPart, true);
  });

  it('goes down the user’s list to a part the score has', () => {
    assert.equal(
      suggestIntroTone(satb, ['Baritone', 'Tenor'])?.part.name,
      'Tenor',
    );
  });

  it('matches a numbered part softly', () => {
    const divided = score([
      { id: 'P1', name: 'Alto 1', measures: [note('D', 4)] },
      { id: 'P2', name: 'Alto 2', measures: [note('B', 3)] },
    ]);

    assert.equal(suggestIntroTone(divided, ['Alto 2'])?.part.name, 'Alto 2');
    assert.equal(suggestIntroTone(divided, ['Alto'])?.part.name, 'Alto 1');
  });

  it('falls back to the top sung part, which may enter later', () => {
    const suggestion = suggestIntroTone(satb, ['Bass']);

    assert.equal(suggestion?.part.name, 'Soprano');
    assert.equal(suggestion?.midi, 76);
    assert.equal(suggestion?.fromPreferredPart, false);
  });

  it('skips a top part that never sings', () => {
    const xml = score([
      { id: 'P1', name: 'Soprano', measures: [rest(16)] },
      { id: 'P2', name: 'Alto', measures: [note('G', 4)] },
    ]);

    assert.equal(suggestIntroTone(xml, [])?.part.name, 'Alto');
  });

  it('uses an instrumental part only when nothing is sung', () => {
    const xml = score([
      { id: 'P1', name: 'Piano', measures: [note('C', 4)] },
      { id: 'P2', name: 'Violin', measures: [note('G', 4)] },
    ]);

    assert.equal(suggestIntroTone(xml, ['Alto'])?.part.name, 'Piano');
  });

  it('gives nothing for a score without notes', () => {
    assert.equal(
      suggestIntroTone(
        score([{ id: 'P1', name: 'Alto', measures: [rest()] }]),
        ['Alto'],
      ),
      null,
    );
    assert.equal(suggestIntroTone('not xml', ['Alto']), null);
  });
});

describe('extractPartFirstNotes', () => {
  it('finds the earliest note when a second voice enters first', () => {
    const xml = score([
      {
        id: 'P1',
        name: 'Women',
        measures: [
          rest(4) +
            note('E', 5) +
            '<backup><duration>8</duration></backup>' +
            note('A', 4, 8).replace('<voice>1</voice>', '<voice>2</voice>'),
        ],
      },
    ]);

    assert.equal(extractPartFirstNotes(xml).get('P1'), 69);
  });

  it('takes the top note when notes start together', () => {
    const xml = score([
      {
        id: 'P1',
        name: 'Women',
        measures: [note('C', 5) + note('E', 5, 4, '<chord/>')],
      },
    ]);

    assert.equal(extractPartFirstNotes(xml).get('P1'), 76);
  });

  it('skips grace notes and applies the part’s transposition', () => {
    const xml = score([
      {
        id: 'P1',
        name: 'Tenor',
        measures: [
          '<attributes><transpose><chromatic>0</chromatic><octave-change>-1</octave-change></transpose></attributes>' +
            note('G', 4, 0, '<grace/>') +
            note('C', 5),
        ],
      },
    ]);

    assert.equal(extractPartFirstNotes(xml).get('P1'), 60);
  });
});
