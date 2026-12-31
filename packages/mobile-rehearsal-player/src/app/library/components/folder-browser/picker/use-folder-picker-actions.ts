import { useCallback, useReducer } from 'react';

import {
  folderPickerFlowReducer,
  INITIAL_FOLDER_PICKER_FLOW,
  type FolderPickerChooseResult,
} from '../model/folder-picker-flow';
import type { FolderBrowserLocation } from '../model/navigation';
import type { FolderBrowserSource } from '../model/types';
import type { FolderBrowserState } from '../use-folder-browser';
import { useNewFolderActions } from './use-new-folder-actions';

const CHOOSE_FAILED_ISSUE = {
  message: 'Something went wrong. Try again.',
  title: 'That did not work',
};

export type FolderPickerChoose = (
  folder: FolderBrowserLocation,
  path: readonly FolderBrowserLocation[],
) => Promise<FolderPickerChooseResult> | FolderPickerChooseResult;

/**
 * The picker's commits: choosing the folder shown (and its conflict
 * recovery), and making a new folder there, which then opens.
 */
export const useFolderPickerActions = <Item>(options: {
  browser: FolderBrowserState<Item>;
  onChoose: FolderPickerChoose;
  /** Called after a successful choose, with the folder's path. */
  onChosen: (path: readonly FolderBrowserLocation[]) => void;
  source: FolderBrowserSource<Item>;
}) => {
  const { browser, onChoose, onChosen, source } = options;
  const [flow, dispatch] = useReducer(
    folderPickerFlowReducer,
    INITIAL_FOLDER_PICKER_FLOW,
  );
  const newFolder = useNewFolderActions({ browser, dispatch, source });
  const { location, navigation } = browser;

  const settle = useCallback(
    async (
      run: () => Promise<FolderPickerChooseResult> | FolderPickerChooseResult,
    ) => {
      const path = navigation.stack;

      dispatch({ type: 'choose-started' });

      try {
        const result = await run();

        dispatch({ result, type: 'choose-finished' });

        if (result.status === 'done') {
          onChosen(path);
        }
      } catch {
        dispatch({ issue: CHOOSE_FAILED_ISSUE, type: 'choose-failed' });
      }
    },
    [navigation.stack, onChosen],
  );

  const choose = useCallback(
    () => settle(() => onChoose(location, navigation.stack)),
    [location, navigation.stack, onChoose, settle],
  );

  const recover = useCallback(() => {
    if (flow.kind === 'issue' && flow.recovery) {
      void settle(flow.recovery.run);
    }
  }, [flow, settle]);

  return { ...newFolder, choose, flow, recover };
};
