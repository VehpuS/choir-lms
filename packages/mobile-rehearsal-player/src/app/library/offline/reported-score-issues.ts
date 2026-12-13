import { getKeepableScoreKey } from './kept-score-changes';
import type { DriveAudioSource } from '@org/audio-library-models';

/** Where the device remembers which sheet music it already said it missed. */
export const REPORTED_SCORE_ISSUES_KEY = 'choirlms.reported-score-issues.v1';
const MAX_REMEMBERED = 200;

type KeyValueStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const getBrowserStorage = (): KeyValueStorage | null => {
  try {
    return (
      (globalThis as { localStorage?: KeyValueStorage }).localStorage ?? null
    );
  } catch {
    return null;
  }
};

const read = (storage: KeyValueStorage | null): string[] => {
  try {
    const parsed: unknown = JSON.parse(
      storage?.getItem(REPORTED_SCORE_ISSUES_KEY) ?? '[]',
    );

    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
};

const issueKey = (source: DriveAudioSource) =>
  `${source.driveFileId}#${getKeepableScoreKey(source)}`;

/**
 * Sheet music that could not be kept when it was added to a kept track is
 * reported once per track and set of score files, not at every launch: the
 * track plays offline either way, and `Keep offline` tries the rest again.
 * Returns true the first time, false after.
 */
export const shouldReportScoreIssue = (
  source: DriveAudioSource,
  storage: KeyValueStorage | null = getBrowserStorage(),
) => {
  const key = issueKey(source);
  const reported = read(storage);

  if (reported.includes(key)) {
    return false;
  }

  try {
    storage?.setItem(
      REPORTED_SCORE_ISSUES_KEY,
      JSON.stringify([...reported, key].slice(-MAX_REMEMBERED)),
    );
  } catch {
    // A full or blocked storage only means the notice may show again.
  }

  return true;
};
