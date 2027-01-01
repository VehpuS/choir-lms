import { cleanup, fireEvent, render } from '@testing-library/react-native/pure';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import type { DriveAudioSource } from '@org/audio-library-models';

import { buildMockPdfSheetMusic } from '../../../../test-support/mock-library/mock-library-fixtures';
import { hasRenderedText } from '../../../../test-support/rendered-text';
import {
  LibrarySelectionServicesProvider,
  type LibrarySelectionServices,
} from '../../selection/library-selection-services';
import {
  subscribeToLibrarySheetMusicRequests,
  type LibrarySheetMusicRequest,
} from '../saved/library-sheet-music-requests';
import { SheetMusicLibraryView } from './sheet-music-library-view';

const services = {
  acknowledge: () => undefined,
  files: { fileLinks: [], folders: [], tree: null },
} as unknown as LibrarySelectionServices;
const score = buildMockPdfSheetMusic('Alto part', 'https://scores.test/a.pdf');
const track = {
  id: 't-1',
  name: 'Alto',
  sheetMusic: [score],
} as unknown as DriveAudioSource;

const renderView = (
  sources: DriveAudioSource[],
  searchQuery: string | null = null,
) =>
  render(
    <LibrarySelectionServicesProvider value={services}>
      <SheetMusicLibraryView
        canMutateLibrary
        searchQuery={searchQuery}
        sort={{ direction: 'asc', field: 'name' }}
        sources={sources}
      />
    </LibrarySelectionServicesProvider>,
  );

describe('SheetMusicLibraryView', () => {
  afterEach(cleanup);

  it('says how to add a score when there is none', async () => {
    await renderView([]);

    assert.ok(hasRenderedText('No sheet music yet'));
  });

  it('lists a track’s score and asks to copy it from the row', async () => {
    const requests: LibrarySheetMusicRequest[] = [];
    const stop = subscribeToLibrarySheetMusicRequests((request) =>
      requests.push(request),
    );
    const view = await renderView([track]);

    assert.ok(hasRenderedText('Only on tracks (1)'));
    assert.ok(hasRenderedText('Alto'));
    await fireEvent.press(view.getByLabelText('Copy Alto part to library'));
    stop();

    assert.deepEqual(
      requests.map((request) =>
        request.kind === 'copy' ? [request.ownerName, request.source.id] : null,
      ),
      [['Alto', score.id]],
    );
  });

  it('says when a search matches nothing', async () => {
    await renderView([track], 'zz');

    assert.ok(hasRenderedText('No sheet music matches “zz”.'));
  });
});
