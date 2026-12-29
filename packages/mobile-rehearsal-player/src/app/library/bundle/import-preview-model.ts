import type { LibraryBundleImportPlan } from '@org/audio-library-runtime';

import { pluralize } from './bundle-flow-model';

/** What the import preview says; the sheet only renders it. */
export type CountTile = { label: string; value: number; tone?: 'ok' | 'warn' };

/** What an import preview adds, reuses and warns about. */
export const buildImportPreviewTiles = (
  plan: Pick<LibraryBundleImportPlan, 'summary'>,
  dropped: { entries: number; details: number },
): { tiles: CountTile[]; droppedLines: string[] } => {
  const { summary } = plan;
  const tiles: CountTile[] = [
    { label: 'new tracks', value: summary.newTracks, tone: 'ok' },
    { label: 'already yours', value: summary.reusedTracks },
    { label: 'loops', value: summary.loops },
    { label: 'playlists', value: summary.playlists },
    { label: 'composites', value: summary.composites },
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
