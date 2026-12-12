import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../test-support/rendered-text';
import { INTRO_SETTINGS_COPY } from '../../library/intro/intro-preferences';
import { IntrosSectionView } from './intros-section';

afterEach(cleanup);

describe('IntrosSectionView', () => {
  it('shows the Play intros switch with what it does', () => {
    render(
      <IntrosSectionView onPlayIntrosChange={() => undefined} playIntros />,
    );

    assert.ok(hasRenderedText(INTRO_SETTINGS_COPY.body));
    assert.equal(
      screen.getByLabelText(INTRO_SETTINGS_COPY.playIntrosLabel).props.checked,
      true,
    );
  });

  it('turns intros off', () => {
    const changes: boolean[] = [];

    render(
      <IntrosSectionView
        onPlayIntrosChange={(value) => changes.push(value)}
        playIntros
      />,
    );
    fireEvent(
      screen.getByLabelText(INTRO_SETTINGS_COPY.playIntrosLabel),
      'valueChange',
      false,
    );

    assert.deepEqual(changes, [false]);
  });
});
