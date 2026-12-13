import { formatByteSize } from '../format-byte-size';
import type {
  SaveFailure,
  SaveFailureReason,
  SavePauseReason,
  SaveQueueSnapshot,
} from './save-queue-types';

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const PERCENT = 100;
/** The finish names this many failed files, then counts the rest. */
const NAMED_FAILURES = 5;
/** Downloading-now names shown before `+N`. */
const NAMED_CURRENT = 2;

export const formatFileCount = (count: number) =>
  `${count} ${count === 1 ? 'file' : 'files'}`;

/** `About 4 min left`, `About 1 h 20 min left`, `Less than a minute left`. */
export const formatTimeLeft = (seconds: number): string => {
  const minutes = Math.round(seconds / SECONDS_PER_MINUTE);

  if (minutes < 1) {
    return 'Less than a minute left';
  }

  if (minutes < MINUTES_PER_HOUR) {
    return `About ${minutes} min left`;
  }

  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;

  return rest === 0
    ? `About ${hours} h left`
    : `About ${hours} h ${rest} min left`;
};

/**
 * Done as a share of the total: bytes when every size is known, else files
 * (an unknown size would make the bytes read as all done). Never 100 while a
 * file is still unsettled.
 */
export const getSaveProgressPercent = (snapshot: SaveQueueSnapshot) => {
  const { bytes, files } = snapshot;
  const settled = files.kept + files.failed;
  const share =
    bytes.total > 0 && bytes.unknownSizeFiles === 0
      ? bytes.done / bytes.total
      : files.total > 0
        ? settled / files.total
        : 0;
  const percent = Math.min(PERCENT, Math.floor(share * PERCENT));

  return settled < files.total ? Math.min(PERCENT - 1, percent) : percent;
};

const describeBytes = (snapshot: SaveQueueSnapshot) => {
  const { bytes } = snapshot;

  if (bytes.total === 0 && bytes.unknownSizeFiles === 0) {
    return null;
  }

  const total = formatByteSize(bytes.total);

  return `${formatByteSize(bytes.done)} of ${bytes.unknownSizeFiles > 0 ? `at least ${total}` : total}`;
};

const describeRate = (bytesPerSecond: number) =>
  `${formatByteSize(bytesPerSecond)}/s`;

const describeCurrent = (names: readonly string[]) => {
  if (names.length === 0) {
    return null;
  }

  const shown = names.slice(0, NAMED_CURRENT).join(', ');
  const more = names.length - NAMED_CURRENT;

  return `Now: ${shown}${more > 0 ? ` +${more}` : ''}`;
};

const PAUSE_TEXT: Record<SavePauseReason, string> = {
  offline: "Paused: no connection. It goes on when you're back online.",
  session: 'Paused: your Google Drive session ended. Reconnect to go on.',
  user: 'Paused. Kept files stay kept; “Resume” goes on from here.',
};

const PAUSE_SHORT_TEXT: Record<SavePauseReason, string> = {
  offline: 'Paused: no connection',
  session: 'Paused: reconnect Google Drive',
  user: 'Paused',
};

export type SaveProgressLines = {
  /** The bar's spoken value, for assistive technology. */
  accessibilityValue: string;
  counts: string;
  current: string | null;
  failed: string | null;
  /** Why the save is waiting, while it is paused. */
  paused: string | null;
  percent: number;
  timing: string | null;
};

/** What the progress view shows for a running save. */
export const describeSaveProgress = (
  snapshot: SaveQueueSnapshot,
): SaveProgressLines => {
  const { files } = snapshot;
  const settled = files.kept + files.failed;
  const percent = getSaveProgressPercent(snapshot);
  const bytes = describeBytes(snapshot);
  const fileCounts = `${settled} of ${formatFileCount(files.total)}`;
  const timing = [
    snapshot.secondsLeft !== undefined
      ? formatTimeLeft(snapshot.secondsLeft)
      : null,
    snapshot.bytesPerSecond !== undefined
      ? describeRate(snapshot.bytesPerSecond)
      : null,
  ].filter((part): part is string => part !== null);

  return {
    accessibilityValue: `${percent} percent, ${fileCounts}`,
    counts: bytes ? `${fileCounts} · ${bytes}` : fileCounts,
    current: describeCurrent(snapshot.current),
    failed: files.failed > 0 ? `${files.failed} failed` : null,
    paused: snapshot.pauseReason ? PAUSE_TEXT[snapshot.pauseReason] : null,
    percent,
    timing: timing.length > 0 ? timing.join(' · ') : null,
  };
};

/**
 * The shell's one-line indicator for a save whose view is hidden:
 * `Saving offline · 123 of 535`, or why it is paused.
 */
export const describeSaveIndicator = (
  snapshot: SaveQueueSnapshot,
  options: { resumed?: boolean } = {},
) => {
  const { files } = snapshot;
  const settled = files.kept + files.failed;
  const counts = `${settled} of ${files.total}`;

  return {
    percent: getSaveProgressPercent(snapshot),
    text: snapshot.pauseReason
      ? `${PAUSE_SHORT_TEXT[snapshot.pauseReason]} · ${counts}`
      : `${options.resumed ? 'Resumed saving offline' : 'Saving offline'} · ${counts}`,
  };
};

const FAILURE_REASON_TEXT: Record<SaveFailureReason, string> = {
  connection: 'the connection kept failing',
  'no-access': 'no access in Google Drive',
  'not-found': 'not found in Google Drive',
  other: 'could not be downloaded',
  session: 'the Google Drive session ended',
  'storage-full': 'this device is out of space',
};

const describeFailure = (failure: SaveFailure) =>
  `${failure.name} (${FAILURE_REASON_TEXT[failure.reason]})`;

const describeFailures = (failures: readonly SaveFailure[]) => {
  if (failures.length === 0) {
    return null;
  }

  const named = failures.slice(0, NAMED_FAILURES).map(describeFailure);
  const more = failures.length - NAMED_FAILURES;

  return `Not kept: ${named.join(', ')}${more > 0 ? `, and ${formatFileCount(more)} more` : ''}.`;
};

const STOP_TEXT = {
  session:
    'Your Google Drive session ended. Reconnect, then keep offline again: kept files are skipped.',
  'storage-full': 'This device is out of space.',
  user: 'Stopped. Keep offline again to get the rest: kept files are skipped.',
} as const;

/** The title and message once a save has ended. */
export const describeSaveFinish = (snapshot: SaveQueueSnapshot) => {
  const { files } = snapshot;
  const isStopped = snapshot.status === 'stopped';
  const kept = isStopped
    ? `${files.kept} of ${formatFileCount(files.total)} kept offline.`
    : `${formatFileCount(files.kept)} kept offline.`;
  const scores =
    files.scoresSkipped > 0
      ? `Sheet music for ${formatFileCount(files.scoresSkipped)} could not be kept.`
      : null;
  const message = [
    kept,
    isStopped && snapshot.stopReason ? STOP_TEXT[snapshot.stopReason] : null,
    describeFailures(snapshot.failures),
    scores,
  ]
    .filter((part): part is string => part !== null)
    .join(' ');
  const hasProblems = files.failed > 0 || files.scoresSkipped > 0;
  const title = isStopped
    ? snapshot.stopReason === 'user'
      ? 'Save stopped'
      : 'Save stopped early'
    : hasProblems
      ? 'Some files were not kept'
      : 'Kept offline';

  return { message, title };
};
