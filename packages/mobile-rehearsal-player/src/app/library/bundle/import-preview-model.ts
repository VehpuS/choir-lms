import type { LibraryBundleImportPlan } from '@org/audio-library-runtime';

import { pluralize } from './bundle-flow-model';

/** What the import preview says; the sheet only renders it. */
export type CountTile = { label: string; value: number; tone?: 'ok' | 'warn' };

/** Shown only when there is some: most bundles hold no saved sheet music. */
export const sheetMusicTile = (count: number): CountTile[] =>
  count > 0 ? [{ label: 'sheet music', value: count }] : [];

/** Scores that come with the sender's marks, which are added to the user's own. */
const markedScoresTile = (count: number): CountTile[] =>
  count > 0
    ? [{ label: count === 1 ? 'marked score' : 'marked scores', value: count }]
    : [];

/** What an import preview adds, reuses and warns about. */
export const buildImportPreviewTiles = (
  plan: Pick<LibraryBundleImportPlan, 'summary'>,
  dropped: { entries: number; details: number },
  markedScores = 0,
): { tiles: CountTile[]; droppedLines: string[] } => {
  const { summary } = plan;
  const tiles: CountTile[] = [
    { label: 'new tracks', value: summary.newTracks, tone: 'ok' },
    { label: 'already yours', value: summary.reusedTracks },
    { label: 'loops', value: summary.loops },
    { label: 'playlists', value: summary.playlists },
    { label: 'composites', value: summary.composites },
    ...sheetMusicTile(summary.sheetMusic),
    ...markedScoresTile(markedScores),
    ...(summary.needsAccessTracks > 0
      ? [
          {
            label: 'need access',
            value: summary.needsAccessTracks,
            tone: 'warn' as const,
          },
        ]
      : []),
  ];

  return {
    tiles,
    droppedLines: [
      ...(dropped.entries > 0
        ? [
            `${pluralize(dropped.entries, 'damaged item')} ${dropped.entries === 1 ? 'was' : 'were'} skipped.`,
          ]
        : []),
      ...(dropped.details > 0
        ? [
            `${pluralize(dropped.details, 'detail')} couldn’t be read and ${dropped.details === 1 ? 'is' : 'are'} left out.`,
          ]
        : []),
    ],
  };
};

/** The line about Drive files whose access the app could not check; null when it checked them all. */
export const describeUncheckedFiles = (
  count: number,
  isDriveConnected: boolean,
): string | null => {
  if (count === 0) {
    return null;
  }

  return isDriveConnected
    ? 'Some files couldn’t be checked right now; you can check again after importing.'
    : `${pluralize(count, 'Google Drive file')} ${count === 1 ? 'hasn’t' : 'haven’t'} been checked. Connect Google Drive to check and play ${count === 1 ? 'it' : 'them'}.`;
};
