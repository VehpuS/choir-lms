import {
  parseLibraryBundle,
  type LibraryBundle,
  type LibraryBundleDropCounts,
} from '@org/audio-library-models';
import type { DriveBundleListing } from '@org/google-drive';

import type { DeviceFile } from '../sheet-music/save-to-drive/device-file-chooser-types';
import {
  describeBundleFailure,
  type BundleCancelled,
  type BundleFailure,
  type BundleServiceDependencies,
} from './bundle-service-types';

type ParsedBundleResult =
  | {
      status: 'ok';
      bundle: LibraryBundle;
      bundleName: string;
      dropped: LibraryBundleDropCounts;
      droppedTotal: number;
      /** Details left out inside entries that were kept. */
      droppedDetails: number;
      /** The user's own backup, as opposed to someone else's bundle. */
      isOwn: boolean;
    }
  | { status: 'refused'; message: string };

export type ReadBundleResult =
  | ParsedBundleResult
  | BundleFailure
  | BundleCancelled;

/** Lists the bundles the user can open: their own and those shared with them. */
export const listBundleChoices = async (
  deps: BundleServiceDependencies,
  signal?: AbortSignal,
): Promise<
  | { status: 'ok'; bundles: DriveBundleListing[] }
  | BundleFailure
  | BundleCancelled
> => {
  const listed = await deps.drive.list(signal);

  if (listed.status === 'aborted') {
    return { status: 'cancelled' };
  }

  return listed.status === 'failed'
    ? describeBundleFailure(listed.reason)
    : { status: 'ok', bundles: listed.bundles };
};

/** Reads and parses one bundle at the boundary: refused text never reaches a plan. */
export const readBundle = async (
  deps: BundleServiceDependencies,
  listing: DriveBundleListing,
  signal?: AbortSignal,
): Promise<ReadBundleResult> => {
  const read = await deps.drive.read(listing.id, signal);

  if (read.status === 'aborted') {
    return { status: 'cancelled' };
  }

  if (read.status === 'failed') {
    return describeBundleFailure(read.reason);
  }

  return parseBundleText(read.text, {
    bundleName: listing.name,
    isOwn: listing.origin === 'mine',
  });
};

/**
 * Reads and parses a file the user chose on this device. It is never the
 * user's own backup to the app, so it is only ever added, never a replacement
 * (openspec/changes/agent-access, Decision 7).
 */
export const readDeviceBundle = async (
  file: Pick<DeviceFile, 'name' | 'read'>,
  signal?: AbortSignal,
): Promise<ParsedBundleResult | BundleCancelled | { status: 'unreadable' }> => {
  try {
    const text = new TextDecoder().decode(await file.read());

    return signal?.aborted
      ? { status: 'cancelled' }
      : parseBundleText(text, { bundleName: file.name, isOwn: false });
  } catch {
    return { status: 'unreadable' };
  }
};

const parseBundleText = (
  text: string,
  file: { bundleName: string; isOwn: boolean },
): ParsedBundleResult => {
  const parsed = parseLibraryBundle(text);

  return parsed.status === 'refused'
    ? { status: 'refused', message: parsed.message }
    : {
        status: 'ok',
        bundle: parsed.bundle,
        dropped: parsed.dropped,
        droppedTotal: parsed.droppedTotal,
        droppedDetails: parsed.droppedDetails,
        ...file,
      };
};

/** Counts for a preview line. */
export const countBundleContents = (bundle: LibraryBundle) => ({
  tracks: bundle.sources.filter((source) => !source.adjustment).length,
  loops: bundle.loops.length,
  playlists: bundle.playlists.length,
  composites: bundle.composites.length,
  sheetMusic: bundle.sheetMusic?.length ?? 0,
  markedScores: bundle.sheetMusicMarks?.length ?? 0,
  recordings: bundle.recordings?.length ?? 0,
});
