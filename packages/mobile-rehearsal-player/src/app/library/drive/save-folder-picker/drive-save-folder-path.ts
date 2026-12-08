import {
  MY_DRIVE_ROOT_LOCATION,
  SHARED_FOLDERS_ROOT_LOCATION,
  type DriveBrowseLocation,
} from '@org/google-drive';

import type { FolderBrowserLocation } from '../../components/folder-browser/model/navigation';

/** A Drive folder as the folders below its root, the shape a track stores. */
export type DriveSaveFolder = {
  path: ReadonlyArray<{ id: string; name: string }>;
  rootKind: DriveBrowseLocation['rootKind'];
};

/** A stored Drive folder as the picker's path, its root in front. */
export const toDriveFolderBrowserPath = (
  folder: DriveSaveFolder,
): FolderBrowserLocation[] => {
  const root =
    folder.rootKind === 'shared'
      ? SHARED_FOLDERS_ROOT_LOCATION
      : MY_DRIVE_ROOT_LOCATION;

  return [
    { id: root.id, name: root.name, rootId: root.id },
    ...folder.path.map(({ id, name }) => ({ id, name, rootId: root.id })),
  ];
};
