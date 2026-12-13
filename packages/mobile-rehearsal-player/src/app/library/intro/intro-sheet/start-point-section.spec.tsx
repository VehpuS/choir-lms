import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  createTrackPlayableItem,
  type DriveAudioSource,
} from '@org/audio-library-models';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../../test-support/rendered-text';
import { createIntroDraft, type IntroDraftAction } from './model';
import { StartPointSection } from './start-point-section';

afterEach(cleanup);

const SOURCE = {
  availability: { status: 'available' },
  createdAt: '2026-12-01T00:00:00.000Z',
  driveFileId: 'file-intro-trim',
  durationMs: 120_000,
  id: 'drive:file-intro-trim',
  mimeType: 'audio/mpeg',
  name: 'Kyrie',
  provider: 'google-drive',
  sourceLocation: { pathSegments: [] },
  tags: [],
} as unknown as DriveAudioSource;

describe('the intro start point section', () => {
  it('shows where the track starts and nudges it', () => {
    const actions: IntroDraftAction[] = [];

    render(
      <StartPointSection
        dispatch={(action) => actions.push(action)}
        draft={createIntroDraft({ intro: { trimStartMs: 1160 } })}
        track={{ durationMs: 120_000, item: createTrackPlayableItem(SOURCE) }}
      />,
    );

    assert.ok(hasRenderedText('Starts at 1.160 s'));
    assert.ok(screen.getByLabelText('Start point'));

    fireEvent.press(screen.getByLabelText('Earlier by 100 milliseconds'));
    fireEvent.press(screen.getByLabelText('Later by 10 milliseconds'));

    assert.deepEqual(actions, [
      { ms: 1060, type: 'trim-set' },
      { ms: 1170, type: 'trim-set' },
    ]);
  });

  it('aligns the start point to the first beat the audio check found', () => {
    const actions: IntroDraftAction[] = [];

    render(
      <StartPointSection
        dispatch={(action) => actions.push(action)}
        draft={createIntroDraft({ intro: { trimStartMs: 1160 } })}
        firstBeatMs={1412}
        track={{ durationMs: 120_000, item: createTrackPlayableItem(SOURCE) }}
      />,
    );

    fireEvent.press(screen.getByLabelText('Align to first beat'));

    assert.deepEqual(actions, [{ ms: 1412, type: 'trim-set' }]);
  });

  it('previews the start point', () => {
    const previews: string[] = [];

    render(
      <StartPointSection
        dispatch={() => undefined}
        draft={createIntroDraft({ intro: { trimStartMs: 1160 } })}
        onPreview={() => previews.push('preview')}
        track={{ durationMs: 120_000, item: createTrackPlayableItem(SOURCE) }}
      />,
    );

    fireEvent.press(screen.getByLabelText('Preview'));

    assert.deepEqual(previews, ['preview']);
  });
});
