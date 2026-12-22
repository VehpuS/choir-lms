import {
  debugLogId,
  withoutNames,
  type DebugLogData,
} from '../../components/debug-log/debug-log-core';
import type { DriveImportExecutionResult } from './drive-import-executor';
import type { DriveImportPlan } from './drive-import-planner';

/**
 * What the debug log says about adding Drive files to the library
 * (in-app-debug-log F1): the plan's counts, how it ended and why items failed.
 * Items are named by a short hash of their library id, and a failure's
 * message has the item's name cut out, so no track or folder name is held.
 */

export const DRIVE_IMPORT_LOG_AREA = 'drive-import';

/** Enough failures to see a pattern; the counts say how many there were. */
const MAX_LOGGED_FAILURES = 10;
const TENTH = 10;

type RecordEvent = (area: string, event: string, data?: DebugLogData) => void;

export const describeDriveImportPlan = (
  plan: DriveImportPlan,
): DebugLogData => ({
  mode: plan.mode,
  ...plan.summary,
});

export const describeDriveImportResult = (
  result: DriveImportExecutionResult,
): DebugLogData => {
  const failures = result.outcomes.flatMap((outcome) =>
    outcome.status === 'failed'
      ? [
          {
            item: debugLogId(outcome.itemId),
            kind: outcome.itemKind,
            error: withoutNames(outcome.errorMessage, [outcome.itemName]),
          },
        ]
      : [],
  );

  return {
    status: result.summary.status,
    counts: result.summary.counts,
    failures: failures.slice(0, MAX_LOGGED_FAILURES),
  };
};

/** Runs an import and writes its start and its end around it. */
export const runWithDriveImportLog = async (
  plan: DriveImportPlan,
  run: () => Promise<DriveImportExecutionResult>,
  dependencies: { record: RecordEvent; now: () => number },
): Promise<DriveImportExecutionResult> => {
  const startedAt = dependencies.now();
  const elapsed = () =>
    Math.round((dependencies.now() - startedAt) * TENTH) / TENTH;

  dependencies.record(
    DRIVE_IMPORT_LOG_AREA,
    'import-started',
    describeDriveImportPlan(plan),
  );

  try {
    const result = await run();

    dependencies.record(DRIVE_IMPORT_LOG_AREA, 'import-finished', {
      ms: elapsed(),
      ...describeDriveImportResult(result),
    });

    return result;
  } catch (error) {
    dependencies.record(DRIVE_IMPORT_LOG_AREA, 'import-failed', {
      ms: elapsed(),
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
};
