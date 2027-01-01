import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_MARKS_PREFERENCES,
  parseMarksPreferences,
  withToolStyle,
} from './marks-preferences.js';

describe('parseMarksPreferences', () => {
  it('reads back what was stored', () => {
    const changed = withToolStyle(DEFAULT_MARKS_PREFERENCES, 'highlight', {
      color: '#abcdef',
      size: 25,
    });

    assert.deepEqual(
      parseMarksPreferences(JSON.parse(JSON.stringify(changed))),
      changed,
    );
  });

  it('falls back per tool where something is missing or wrong', () => {
    assert.deepEqual(
      parseMarksPreferences({
        isHidden: 'yes',
        tools: { pen: { color: 'red', size: 900 } },
      }),
      {
        ...DEFAULT_MARKS_PREFERENCES,
        tools: {
          ...DEFAULT_MARKS_PREFERENCES.tools,
          pen: { color: DEFAULT_MARKS_PREFERENCES.tools.pen.color, size: 12 },
        },
      },
    );
    assert.deepEqual(parseMarksPreferences(null), DEFAULT_MARKS_PREFERENCES);
  });
});

describe('withToolStyle', () => {
  it('keeps the last picked color beside the presets', () => {
    const picked = withToolStyle(DEFAULT_MARKS_PREFERENCES, 'pen', {
      color: '#abcdef',
    });
    const preset = withToolStyle(picked, 'pen', { color: '#111111' });

    assert.equal(preset.tools.pen.color, '#111111');
    assert.equal(preset.tools.pen.pickedColor, '#abcdef');
  });
});
