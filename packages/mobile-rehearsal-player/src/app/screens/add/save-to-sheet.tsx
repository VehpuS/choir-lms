import { FolderPickerSheet } from '../../library/components/folder-browser';
import type { FolderPickerChooseResult } from '../../library/components/folder-browser/model/folder-picker-flow';
import type { DriveSaveTo } from '../../library/saved-rehearsal-library/use-drive-save-to';
import type { UseLibraryFilesResult } from '../../library/saved-rehearsal-library/use-library-files';
import { useLibraryPickerSource } from './use-library-picker-source';

const SAVE_TO_FAILED = {
  message:
    'The track could not be saved into that folder. Check the library and try again.',
  title: 'Could not save track',
};

type SaveToSheetProps = {
  files: UseLibraryFilesResult;
  onSaved: (
    folder: { id: string; name: string },
    track: { id: string; name: string },
  ) => void;
  saveTo: DriveSaveTo;
};

/**
 * `Save to…` on an Add row (unified-folder-browser 5.3): the library picker,
 * labeled `Save here`, saving the Drive track straight into the folder shown.
 * It shares recent destinations with every library move.
 */
export const SaveToSheet = ({ files, onSaved, saveTo }: SaveToSheetProps) => {
  const { folderExists, source } = useLibraryPickerSource(files);
  const track = saveTo.source;

  if (!source || !track) {
    return null;
  }

  const choose = async (folder: {
    id: string;
    name: string;
  }): Promise<FolderPickerChooseResult> => {
    if (await saveTo.save(folder.id)) {
      onSaved(folder, track);

      return { status: 'done' };
    }

    // Shown in the picker, above its footer, not as the Files banner.
    files.clearIssue();

    return { issue: SAVE_TO_FAILED, status: 'issue' };
  };

  return (
    <FolderPickerSheet
      eyebrow={`Save “${track.name}”`}
      folderExists={folderExists}
      isVisible
      onChoose={(folder) => choose(folder)}
      onClose={saveTo.close}
      recentPurpose="library-move"
      rootEyebrow="Library"
      searchEverywhereLabel="the whole library"
      source={source}
      title="Choose a folder"
      verb="Save"
    />
  );
};
