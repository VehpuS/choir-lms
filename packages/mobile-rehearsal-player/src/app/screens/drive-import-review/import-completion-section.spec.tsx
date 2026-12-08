import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';

import { createDriveImportCompletionSummary } from '../../library/saved-rehearsal-library/drive-import-status';
import { hasRenderedText } from '../../../test-support/rendered-text';
import { ImportCompletionSection } from './import-completion-section';

const noop = () => undefined;
const SUMMARY = createDriveImportCompletionSummary([
  { itemId: 'a', itemKind: 'source', itemName: 'Alto.mp3', status: 'created' },
]);
const MOVE_LABEL = 'Move 2 items…';

describe('ImportCompletionSection', () => {
  afterEach(cleanup);

  it('offers Move N items… while the imported items are in place', () => {
    let moves = 0;

    render(
      <ImportCompletionSection
        moveAction={{ label: MOVE_LABEL, onPress: () => (moves += 1) }}
        onRetryFailed={noop}
        outcomes={[]}
        summary={SUMMARY}
      />,
    );

    fireEvent.press(screen.getByLabelText(MOVE_LABEL));
    assert.equal(moves, 1);
  });

  it('says where the items went once they were moved', () => {
    render(
      <ImportCompletionSection
        moveAcknowledgment={{
          message: '2 items moved to Concerts.',
          title: 'Moved to folder',
        }}
        onRetryFailed={noop}
        outcomes={[]}
        summary={SUMMARY}
      />,
    );

    assert.ok(hasRenderedText('2 items moved to Concerts.'));
    assert.equal(screen.queryByLabelText(MOVE_LABEL), null);
  });
});
