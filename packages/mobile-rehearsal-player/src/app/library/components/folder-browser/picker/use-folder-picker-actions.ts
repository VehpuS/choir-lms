import { useCallback, useEffect, useReducer } from 'react';

import {
  folderPickerFlowReducer,
  INITIAL_FOLDER_PICKER_FLOW,
  type FolderPickerChooseResult,
} from '../model/folder-picker-flow';
import type { FolderBrowserLocation } from '../model/navigation';
import type { FolderBrowserSource } from '../model/types';
import type { FolderBrowserState } from '../use-folder-browser';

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
 * recovery), and making a new folder there, which then opens. A conflict or
 * a half-typed name is dropped when the user moves to another folder.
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
  const { location, navigation } = browser;

  useEffect(() => {
    dispatch({ type: 'dismissed' });
  }, [location.id, location.rootId]);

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

  const createFolder = useCallback(
    async (name: string) => {
      if (!source.createFolder || !name.trim()) {
        return;
      }

      dispatch({ type: 'create-started' });
      const result = await source.createFolder(location, name);

      if (result.status === 'failed') {
        dispatch({ issue: result.issue, type: 'create-failed' });
        return;
      }

      dispatch({ type: 'create-finished' });
      browser.openAt([...navigation.stack, result.location]);
    },
    [browser, location, navigation.stack, source],
  );

  return {
    choose,
    createFolder,
    dismiss: useCallback(() => dispatch({ type: 'dismissed' }), []),
    flow,
    recover,
    setName: useCallback(
      (name: string) => dispatch({ name, type: 'name-changed' }),
      [],
    ),
    startNewFolder: useCallback(
      () => dispatch({ type: 'new-folder-started' }),
      [],
    ),
  };
};
