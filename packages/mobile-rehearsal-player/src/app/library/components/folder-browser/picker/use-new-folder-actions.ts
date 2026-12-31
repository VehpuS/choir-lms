import { useCallback, useEffect, type Dispatch } from 'react';

import type { FolderPickerFlowAction } from '../model/folder-picker-flow';
import type { FolderBrowserSource } from '../model/types';
import type { FolderBrowserState } from '../use-folder-browser';

const CREATE_FAILED_ISSUE = {
  message: 'Something went wrong. Try again.',
  title: 'Could not create folder',
};

/**
 * Making a folder inside the one shown, which then opens: the part of a
 * picker's flow every picker shares, with or without a commit of its own. A
 * half-typed name (or a conflict) is dropped when the user moves to another
 * folder.
 */
export const useNewFolderActions = <Item>(options: {
  browser: FolderBrowserState<Item>;
  dispatch: Dispatch<FolderPickerFlowAction>;
  source: FolderBrowserSource<Item>;
}) => {
  const { browser, dispatch, source } = options;
  const { location, navigation } = browser;

  useEffect(() => {
    dispatch({ type: 'dismissed' });
  }, [dispatch, location.id, location.rootId]);

  const createFolder = useCallback(
    async (name: string) => {
      if (!source.createFolder || !name.trim()) {
        return;
      }

      dispatch({ type: 'create-started' });

      try {
        const result = await source.createFolder(location, name);

        if (result.status === 'failed') {
          dispatch({ issue: result.issue, type: 'create-failed' });
          return;
        }

        dispatch({ type: 'create-finished' });
        browser.openAt([...navigation.stack, result.location]);
      } catch {
        dispatch({ issue: CREATE_FAILED_ISSUE, type: 'create-failed' });
      }
    },
    [browser, dispatch, location, navigation.stack, source],
  );

  return {
    /** Whether `New folder` is offered in the folder shown. */
    canCreate:
      source.createFolder !== undefined &&
      (source.canCreateFolderIn?.(location) ?? true),
    createFolder,
    dismiss: useCallback(() => dispatch({ type: 'dismissed' }), [dispatch]),
    setName: useCallback(
      (name: string) => dispatch({ name, type: 'name-changed' }),
      [dispatch],
    ),
    startNewFolder: useCallback(
      () => dispatch({ type: 'new-folder-started' }),
      [dispatch],
    ),
  };
};
