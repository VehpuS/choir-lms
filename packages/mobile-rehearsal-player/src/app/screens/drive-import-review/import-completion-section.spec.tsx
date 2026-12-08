import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';

import { createLibraryFilesSuccessFeedback } from '../../library/components/saved-rehearsal-library-section/library-files-success-feedback';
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

  it('says where the items went, with Open and Undo', () => {
    const pressed: string[] = [];

    render(
      <ImportCompletionSection
        moveFeedback={createLibraryFilesSuccessFeedback({
          action: { folderId: 'archive', label: 'Open Archive' },
          message: '2 items moved to Archive.',
          title: 'Moved to folder',
          undo: { label: 'Undo', run: () => void pressed.push('undo') },
        })}
        onDismissMoveFeedback={() => pressed.push('dismiss')}
        onOpenFolder={(folderId) => pressed.push(`open ${folderId}`)}
        onRetryFailed={noop}
        outcomes={[]}
        summary={SUMMARY}
      />,
    );

    assert.ok(hasRenderedText('2 items moved to Archive.'));
    assert.equal(screen.queryByLabelText(MOVE_LABEL), null);
    fireEvent.press(screen.getByLabelText('Open Archive'));
    fireEvent.press(screen.getByLabelText('Undo'));
    assert.deepEqual(pressed, ['open archive', 'dismiss', 'undo']);
  });
});
