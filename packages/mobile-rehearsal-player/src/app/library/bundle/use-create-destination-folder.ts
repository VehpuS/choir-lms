import { useCallback, type Dispatch, type SetStateAction } from 'react';

import type { LibraryCreateFolderOutcome } from '../components/folder-browser/sources/library-folder-source';
import type { BundleImportDependencies } from './bundle-service-types';
import { createDestinationFolder } from './create-destination-folder';
import type { RestoreImportState } from './restore-import-state';

/** `New folder` in the destination step; the picker then browses the library with it. */
export const useCreateDestinationFolder = (
  deps: BundleImportDependencies,
  setState: Dispatch<SetStateAction<RestoreImportState>>,
) =>
  useCallback(
    async (
      parentFolderId: string,
      name: string,
    ): Promise<LibraryCreateFolderOutcome> => {
      const result = await createDestinationFolder(deps, parentFolderId, name);

      if (result.status === 'failed') {
        return { didComplete: false, issue: result.issue };
      }

      setState((current) =>
        current.step === 'destination'
          ? { ...current, library: result.library }
          : current,
      );

      return {
        createdFolderId: result.folderId,
        didComplete: true,
        issue: null,
      };
    },
    [deps, setState],
  );
