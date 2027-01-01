import { cleanup, fireEvent, render } from '@testing-library/react-native/pure';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  getPracticeToolsModel,
  type PracticeToolId,
} from '../../practice-tools/practice-tools-model';
import { ViewerToolbar } from './viewer-toolbar';
import {
  isNarrowToolbar,
  listDirectPracticeTools,
} from './viewer-toolbar-model';

const noop = () => undefined;

const renderToolbar = async (hasLoadedItem: boolean) => {
  const toggled: PracticeToolId[] = [];
  const view = await render(
    <ViewerToolbar
      hasLoadedItem={hasLoadedItem}
      isFitted={false}
      isPlaybackToggleDisabled={!hasLoadedItem}
      isPlaying={false}
      isScore={false}
      onFit={undefined}
      onGoTo={undefined}
      onTogglePlayback={noop}
      onZoomIn={noop}
      onZoomOut={noop}
      orientation="row"
      practiceTools={{
        closeMenu: noop,
        isMenuOpen: false,
        model: getPracticeToolsModel({
          piano: { checked: true },
          pitch: { checked: false },
          recording: { checked: false },
        }),
        toggleMenu: noop,
        toggleTool: (id) => toggled.push(id),
      }}
      zoom={1}
    />,
  );

  return { toggled, view };
};

describe('ViewerToolbar', () => {
  afterEach(cleanup);

  it('puts the tools in place of play when nothing is loaded', async () => {
    const { toggled, view } = await renderToolbar(false);

    await fireEvent.press(view.getByLabelText('Pitch detection, off'));
    await fireEvent.press(view.getByLabelText('Piano, on'));

    assert.deepEqual(toggled, ['pitch', 'piano']);
    assert.equal(view.queryByLabelText('Play'), null);
    assert.equal(view.queryByLabelText('Practice tools'), null);
    assert.equal(view.queryByLabelText('Recording'), null);
  });

  it('keeps play and the Practice tools menu while an item is loaded', async () => {
    const { view } = await renderToolbar(true);

    assert.ok(view.getByLabelText('Play'));
    assert.ok(view.getByLabelText('Practice tools'));
    assert.equal(view.queryByLabelText('Piano, on'), null);
  });
});

describe('viewer toolbar model', () => {
  it('offers only what the platform has', () => {
    assert.deepEqual(
      listDirectPracticeTools(
        getPracticeToolsModel({
          piano: { checked: false },
          pitch: null,
          recording: { checked: false },
        }),
      ).map(({ id }) => id),
      ['piano'],
    );
  });

  it('gives the zoom value up on a phone upright', () => {
    assert.equal(isNarrowToolbar(390), true);
    assert.equal(isNarrowToolbar(430), false);
  });
});
