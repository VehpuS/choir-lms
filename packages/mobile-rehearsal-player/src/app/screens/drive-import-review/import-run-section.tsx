import type { DriveImportControllerState } from '../../library/saved-rehearsal-library/use-drive-import-controller';
import { ImportCompletionSection } from './import-completion-section';
import { ImportProgressSection } from './import-progress-section';
import type { useImportQuickMove } from './use-import-quick-move';

type ImportRunSectionProps = {
  driveImportState: DriveImportControllerState;
  onOpenFolder: (folderId: string) => void;
  onRetryFailed: () => void;
  quickMove: Pick<
    ReturnType<typeof useImportQuickMove>,
    'dismissFeedback' | 'feedback' | 'moveAction'
  >;
};

/** The import once it has started: its progress, then what came of it. */
export const ImportRunSection = ({
  driveImportState,
  onOpenFolder,
  onRetryFailed,
  quickMove,
}: ImportRunSectionProps) => {
  switch (driveImportState.status) {
    case 'executing':
      return <ImportProgressSection progress={driveImportState.progress} />;
    case 'completed':
      return (
        <ImportCompletionSection
          moveAction={quickMove.moveAction}
          moveFeedback={quickMove.feedback}
          onDismissMoveFeedback={quickMove.dismissFeedback}
          onOpenFolder={onOpenFolder}
          onRetryFailed={onRetryFailed}
          outcomes={driveImportState.result.outcomes}
          summary={driveImportState.result.summary}
        />
      );
    default:
      return null;
  }
};
