import type {
  PlacementItem,
  PlacementMode,
  PlacementPlanEntry,
  PlacementResolution,
} from '@org/audio-library-runtime';
import { useCallback, useState, type ReactNode } from 'react';

import type { FolderPickerChooseResult } from '../components/folder-browser/model/folder-picker-flow';
import type { BulkOperationResult } from '../saved-rehearsal-library/library-files-bulk-operations';
import type { LibraryFilesIssue } from '../saved-rehearsal-library/library-files-operation-helpers';
import type { UseLibraryFilesResult } from '../saved-rehearsal-library/use-library-files';
import { FilesBulkDestinationPickerSheet } from './files-bulk-destination-picker-sheet';
import { FilesBulkPlacementReview } from './files-bulk-placement-review';

type PlacementState = {
  /** Set once the destination is chosen and the plan needs a decision. */
  review: {
    destinationFolderId: string;
    entries: PlacementPlanEntry[];
    resolutions: Record<string, PlacementResolution>;
  } | null;
  /** The nodes acted on, read once when the action starts. */
  items: PlacementItem[];
  mode: PlacementMode;
};

/** A copy or move that went through, for the caller's acknowledgment. */
export type FilesBulkPlacementOutcome = {
  destinationFolderId: string;
  destinationName: string;
  mode: PlacementMode;
  result: BulkOperationResult;
};

const FALLBACK_PLACEMENT_ISSUE: LibraryFilesIssue = {
  message: 'Some items may not have been placed.',
  title: 'Could not place the items',
};
const FALLBACK_DESTINATION_NAME = 'the folder';

/**
 * A bulk copy or move of library nodes: the destination picker, the conflict
 * review when the plan needs a decision, and one write through `files.bulk`.
 * Files' selection actions and a finished Drive import (unified-folder-browser
 * 5.4) share it, so conflicts and blocked targets behave the same in both.
 */
export const useFilesBulkPlacement = ({
  files,
  onPlaced,
}: {
  files: UseLibraryFilesResult;
  onPlaced: (outcome: FilesBulkPlacementOutcome) => void;
}) => {
  const [placement, setPlacement] = useState<PlacementState | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [issue, setIssue] = useState<LibraryFilesIssue | null>(null);

  const closePlacement = useCallback(() => {
    setPlacement(null);
    setIssue(null);
  }, []);

  const getDestinationName = (folderId: string) =>
    files.destinationFolders.find(({ folder }) => folder.id === folderId)
      ?.folder.name ?? FALLBACK_DESTINATION_NAME;

  const applyPlacement = async (options: {
    destinationFolderId: string;
    entries: PlacementPlanEntry[];
    mode: PlacementMode;
    resolutions: Record<string, PlacementResolution>;
  }): Promise<LibraryFilesIssue | null> => {
    setIsMutating(true);
    const result = await files.bulk.applyPlacement({
      destinationFolderId: options.destinationFolderId,
      mode: options.mode,
      plan: options.entries,
      resolutions: options.resolutions,
    });

    setIsMutating(false);

    if (!result.didComplete) {
      setIssue(result.issue);
      return result.issue ?? FALLBACK_PLACEMENT_ISSUE;
    }

    closePlacement();
    onPlaced({
      destinationFolderId: options.destinationFolderId,
      destinationName: getDestinationName(options.destinationFolderId),
      mode: options.mode,
      result,
    });
    return null;
  };

  const submitDestination = async (
    destinationFolderId: string,
  ): Promise<FolderPickerChooseResult> => {
    if (!placement) {
      return { status: 'done' };
    }

    const entries = files.bulk.planPlacement({
      destinationFolderId,
      items: placement.items,
      mode: placement.mode,
    });

    // Nothing to decide: place straight away rather than ask an empty question.
    if (entries.every(({ status }) => status === 'ready')) {
      const failure = await applyPlacement({
        destinationFolderId,
        entries,
        mode: placement.mode,
        resolutions: {},
      });

      // The picker shows the failure in place, not the review's card.
      setIssue(null);

      return failure
        ? {
            issue: { message: failure.message, title: failure.title },
            status: 'issue',
          }
        : { status: 'done' };
    }

    setIssue(null);
    setPlacement({
      ...placement,
      review: {
        destinationFolderId,
        entries,
        // Keeping both loses nothing, so it is the starting choice.
        resolutions: Object.fromEntries(
          entries
            .filter(({ status }) => status === 'conflict')
            .map(({ itemId }) => [itemId, 'keep-both' as const]),
        ),
      },
    });

    // The picker's work is done; the review takes over from here.
    return { status: 'done' };
  };

  // The picker closes itself after a choice; a review it handed over stays.
  const closePicker = useCallback(() => {
    setPlacement((current) => (current?.review ? current : null));
  }, []);

  const start = useCallback((mode: PlacementMode, items: PlacementItem[]) => {
    setIssue(null);
    setPlacement({ items, mode, review: null });
  }, []);

  const review = placement?.review ?? null;
  const nodes: ReactNode = (
    <>
      <FilesBulkDestinationPickerSheet
        files={files}
        items={placement?.items ?? []}
        mode={placement && !review ? placement.mode : null}
        onChoose={submitDestination}
        onClose={closePicker}
      />
      {placement && review ? (
        <FilesBulkPlacementReview
          destinationName={getDestinationName(review.destinationFolderId)}
          entries={review.entries}
          isMutating={isMutating}
          issue={issue}
          mode={placement.mode}
          onCancel={closePlacement}
          onConfirm={() => {
            void applyPlacement({
              destinationFolderId: review.destinationFolderId,
              entries: review.entries,
              mode: placement.mode,
              resolutions: review.resolutions,
            });
          }}
          onResolve={(itemId, resolution) => {
            setPlacement({
              ...placement,
              review: {
                ...review,
                resolutions: { ...review.resolutions, [itemId]: resolution },
              },
            });
          }}
          resolutions={review.resolutions}
        />
      ) : null}
    </>
  );

  return { nodes, start };
};
