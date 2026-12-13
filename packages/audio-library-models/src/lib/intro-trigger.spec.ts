import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ITEM_START_KINDS,
  type IntroLookup,
  type ItemStartKind,
  resolvePlayableItemIntro,
  shouldPlayIntro,
} from './intro-trigger.ts';
import type { ItemIntro } from './item-intro.ts';
import { DEFAULT_PLAYBACK_SHAPING } from './playback-shaping.ts';
import type { DriveAudioSource } from './rehearsal-domain.ts';

const intro = (seconds: number): ItemIntro => ({
  leadIn: { kind: 'silent', seconds },
});

const source = (extra: Partial<DriveAudioSource> = {}) =>
  ({ id: 's1', name: 'Snow', ...extra }) as DriveAudioSource;

const lookup = (
  tracks: Record<string, ItemIntro | undefined> = {},
  loops: Record<string, ItemIntro | undefined> = {},
): IntroLookup => ({
  track: (id) => (id in tracks ? { intro: tracks[id] } : undefined),
  loop: (id) => (id in loops ? { intro: loops[id] } : undefined),
});

describe('shouldPlayIntro', () => {
  const plays = (kind: ItemStartKind) =>
    shouldPlayIntro({ kind, intro: intro(2), playIntros: true });

  const fromBeginning: readonly ItemStartKind[] = [
    'start',
    'restart',
    'queue-advance',
    'queue-previous',
  ];
  const continuing: readonly ItemStartKind[] = [
    'resume',
    'seek',
    'scrub',
    'marker-jump',
    'loop-repeat',
    'audio-reload',
  ];

  it('plays when an item starts from its beginning', () => {
    for (const kind of fromBeginning) {
      assert.equal(plays(kind), true, kind);
    }
  });

  it('does not play when playback continues inside the item', () => {
    for (const kind of continuing) {
      assert.equal(plays(kind), false, kind);
    }
  });

  it('has a rule for every kind of start', () => {
    assert.deepEqual(
      [...fromBeginning, ...continuing].sort(),
      [...ITEM_START_KINDS].sort(),
    );
  });

  it('does not play with Play intros off', () => {
    assert.equal(
      shouldPlayIntro({ kind: 'start', intro: intro(2), playIntros: false }),
      false,
    );
  });

  it('does not play for an item without an intro', () => {
    assert.equal(
      shouldPlayIntro({ kind: 'start', intro: undefined, playIntros: true }),
      false,
    );
  });

  it('does not play for the loop editor’s preview', () => {
    assert.equal(
      shouldPlayIntro({
        kind: 'start',
        intro: intro(2),
        playIntros: true,
        isLoopPreview: true,
      }),
      false,
    );
  });
});

describe('resolvePlayableItemIntro', () => {
  it('gives a track its own intro', () => {
    const own = intro(2);

    assert.equal(
      resolvePlayableItemIntro(
        { kind: 'track', source: source({ intro: own }) },
        lookup(),
      ),
      own,
    );
  });

  it('gives an adjusted track its parent’s intro when it has none', () => {
    const parents = intro(4);
    const adjusted = source({
      adjustment: {
        sourceRef: 'parent',
        sourceName: 'Snow',
        transform: { ...DEFAULT_PLAYBACK_SHAPING, speedMultiplier: 0.8 },
      },
    });

    assert.equal(
      resolvePlayableItemIntro(
        { kind: 'track', source: adjusted },
        lookup({ parent: parents }),
      ),
      parents,
    );
  });

  it('gives a loop its own intro, never its track’s', () => {
    const loops = intro(1);

    assert.equal(
      resolvePlayableItemIntro(
        { kind: 'loop', loopId: 'l1', source: source({ intro: intro(5) }) },
        lookup({}, { l1: loops }),
      ),
      loops,
    );
    assert.equal(
      resolvePlayableItemIntro(
        { kind: 'loop', loopId: 'l2', source: source({ intro: intro(5) }) },
        lookup(),
      ),
      undefined,
    );
  });

  it('gives no intro to a composite or a recording', () => {
    const withIntro = source({ intro: intro(2) });

    assert.equal(
      resolvePlayableItemIntro(
        { kind: 'composite', source: withIntro },
        lookup(),
      ),
      undefined,
    );
    assert.equal(
      resolvePlayableItemIntro(
        { kind: 'track', recordingId: 'r1', source: withIntro },
        lookup(),
      ),
      undefined,
    );
  });
});
