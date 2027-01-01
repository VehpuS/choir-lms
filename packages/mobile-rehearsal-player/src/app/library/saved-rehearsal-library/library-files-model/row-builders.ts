import { compact } from 'es-toolkit/compat';

import {
  createLoopPlayableItem,
  formatTransformLabel,
  getLoopDisplayDurationMs,
  resolveCompositePlayableItem,
  getSourceDisplayDurationMs,
  type CompositeTrack,
  type LibrarySheetMusic,
  type NamedLoop,
  type Playlist,
  type RehearsalLibraryFileLinkNode,
  type RehearsalLibraryFileTree,
  type RehearsalLibraryFolderNode,
} from '@org/audio-library-models';

import { buildCompositeLibraryRow } from '../../composite/list/composites-library-model';
import {
  formatLengthLabel,
  type DriveLibrarySource,
} from '../../drive/utils/drive-library-view-model';
import { ROW_META_SEPARATOR } from '../../../components/row-meta-line/model';
import { formatSavedLoopBracketLabel } from '../../loops/utils/saved-loop-view-model';
import { describeSheetMusicRow } from '../../sheet-music/manager/model';

import {
  formatPluralizedCount,
  formatTrackMetaLabel,
  formatUnavailableTrackMetaLabel,
} from './track-meta';
import type {
  LibraryFilesCompositeRow,
  LibraryFilesFolderChildCounts,
  LibraryFilesFolderRow,
  LibraryFilesLoopRow,
  LibraryFilesPlaylistRow,
  LibraryFilesSheetMusicRow,
  LibraryFilesTrackRow,
} from './types';

type LibraryFilesEntityNameByKey = Map<string, string>;

const DEFAULT_UNAVAILABLE_TRACK_MESSAGE =
  'This saved track is not currently available for playback.';
const DEFAULT_UNAVAILABLE_LOOP_MESSAGE =
  'This saved loop is not currently available for playback.';
const MISSING_LOOP_SOURCE_MESSAGE =
  'Restore the parent track before playing this saved loop.';

const PLAYLIST_KIND_LABEL = 'Playlist';
const SHEET_MUSIC_KIND_LABEL = 'Sheet music';

export { formatPluralizedCount, formatTrackMetaLabel };

const formatPluralizedItemCount = (count: number) => {
  return formatPluralizedCount(count, 'item');
};

const formatFolderSupportingLabel = (counts: LibraryFilesFolderChildCounts) => {
  if (counts.totalCount === 0) {
    return formatPluralizedItemCount(0);
  }

  if (counts.unknownCount > 0) {
    return formatPluralizedItemCount(counts.totalCount);
  }

  const musicSegments = compact([
    counts.trackCount > 0
      ? formatPluralizedCount(counts.trackCount, 'track')
      : undefined,
    counts.loopCount > 0
      ? formatPluralizedCount(counts.loopCount, 'loop')
      : undefined,
    counts.playlistCount > 0
      ? formatPluralizedCount(counts.playlistCount, 'playlist')
      : undefined,
    counts.compositeCount > 0
      ? formatPluralizedCount(counts.compositeCount, 'composite')
      : undefined,
    counts.sheetMusicCount > 0
      ? formatPluralizedCount(counts.sheetMusicCount, 'sheet music file')
      : undefined,
  ]);
  const folderSegment =
    counts.folderCount > 0
      ? formatPluralizedCount(counts.folderCount, 'folder')
      : undefined;

  if (musicSegments.length === 0) {
    return folderSegment ?? formatPluralizedItemCount(counts.totalCount);
  }

  if (musicSegments.length === 1 && folderSegment) {
    return `${musicSegments[0]}${ROW_META_SEPARATOR}${folderSegment}`;
  }

  return musicSegments.join(ROW_META_SEPARATOR);
};

const createEntityReferenceKey = (
  entityKind: RehearsalLibraryFileLinkNode['entityKind'],
  entityId: string,
) => {
  return `${entityKind}:${entityId}`;
};

export const buildEntityNameByKey = (options: {
  savedComposites?: readonly Pick<CompositeTrack, 'id' | 'name'>[];
  savedLoops: NamedLoop[];
  savedPlaylists: Playlist[];
  savedSheetMusic?: readonly LibrarySheetMusic[];
  savedSources: DriveLibrarySource[];
}): LibraryFilesEntityNameByKey => {
  const names = new Map<string, string>();

  for (const source of options.savedSources) {
    names.set(createEntityReferenceKey('track', source.id), source.name);
  }

  for (const loop of options.savedLoops) {
    names.set(createEntityReferenceKey('loop', loop.id), loop.name);
  }

  for (const playlist of options.savedPlaylists) {
    names.set(createEntityReferenceKey('playlist', playlist.id), playlist.name);
  }

  for (const composite of options.savedComposites ?? []) {
    names.set(
      createEntityReferenceKey('composite', composite.id),
      composite.name,
    );
  }

  for (const sheetMusic of options.savedSheetMusic ?? []) {
    names.set(
      createEntityReferenceKey('sheet-music', sheetMusic.id),
      sheetMusic.source.label,
    );
  }

  return names;
};

const resolveFileLinkLabel = (options: {
  entityNameByKey: LibraryFilesEntityNameByKey;
  fileLink: RehearsalLibraryFileLinkNode;
}) => {
  return (
    options.fileLink.visibleName ??
    options.entityNameByKey.get(
      createEntityReferenceKey(
        options.fileLink.entityKind,
        options.fileLink.entityId,
      ),
    ) ??
    options.fileLink.entityId
  );
};

/**
 * Loops per parent track. An adjusted loop is its own row with its own
 * transform, so it is left out of its source's count (task 8.62).
 */
export const countLoopsBySourceId = (
  loops: Pick<NamedLoop, 'sourceId' | 'transform'>[],
) => {
  const counts = new Map<string, number>();

  for (const loop of loops) {
    if (loop.transform) {
      continue;
    }

    counts.set(loop.sourceId, (counts.get(loop.sourceId) ?? 0) + 1);
  }

  return counts;
};

export const buildFolderChildCounts = (options: {
  folderId: string;
  tree: RehearsalLibraryFileTree;
}): LibraryFilesFolderChildCounts => {
  const counts: LibraryFilesFolderChildCounts = {
    compositeCount: 0,
    folderCount: 0,
    loopCount: 0,
    playlistCount: 0,
    sheetMusicCount: 0,
    totalCount: 0,
    trackCount: 0,
    unknownCount: 0,
  };

  for (const folder of options.tree.folders) {
    if (folder.parentFolderId !== options.folderId) {
      continue;
    }

    counts.folderCount += 1;
    counts.totalCount += 1;
  }

  for (const fileLink of options.tree.fileLinks) {
    if (fileLink.parentFolderId !== options.folderId) {
      continue;
    }

    counts.totalCount += 1;

    switch (fileLink.entityKind) {
      case 'loop':
        counts.loopCount += 1;
        break;
      case 'playlist':
        counts.playlistCount += 1;
        break;
      case 'composite':
        counts.compositeCount += 1;
        break;
      case 'sheet-music':
        counts.sheetMusicCount += 1;
        break;
      case 'track':
        counts.trackCount += 1;
        break;
      default:
        counts.unknownCount += 1;
        break;
    }
  }

  return counts;
};

export const buildFolderRow = (options: {
  childCounts: LibraryFilesFolderChildCounts;
  folder: RehearsalLibraryFolderNode;
}): LibraryFilesFolderRow => {
  return {
    childCount: options.childCounts.totalCount,
    folder: options.folder,
    kind: 'folder',
    label: options.folder.name,
    supportingLabel: [
      formatFolderSupportingLabel(options.childCounts),
      // The folder an import created says where it came from; nothing inside does.
      options.folder.importedFrom
        ? `Imported from ${options.folder.importedFrom.author}`
        : undefined,
    ]
      .filter(Boolean)
      .join(ROW_META_SEPARATOR),
  };
};

export const buildTrackRow = (options: {
  entityNameByKey: LibraryFilesEntityNameByKey;
  fileLink: RehearsalLibraryFileLinkNode;
  loopCount?: number;
  source: DriveLibrarySource;
}): LibraryFilesTrackRow => {
  const isAvailable = options.source.availability.status === 'available';

  return {
    fileLink: options.fileLink,
    isPlayable: isAvailable,
    kind: 'track',
    label: resolveFileLinkLabel(options),
    loopCount: options.loopCount ?? 0,
    message: isAvailable
      ? undefined
      : (options.source.availability.message ??
        DEFAULT_UNAVAILABLE_TRACK_MESSAGE),
    source: options.source,
    supportingLabel: isAvailable
      ? formatTrackMetaLabel({
          loopCount: options.loopCount ?? 0,
          source: options.source,
          withDuration: true,
        })
      : formatUnavailableTrackMetaLabel(options.source),
  };
};

export const buildLoopRow = (options: {
  entityNameByKey: LibraryFilesEntityNameByKey;
  fileLink: RehearsalLibraryFileLinkNode;
  loop: NamedLoop;
  source: DriveLibrarySource | null;
}): LibraryFilesLoopRow => {
  const playableItem =
    options.source && options.source.availability.status === 'available'
      ? createLoopPlayableItem(options.loop, options.source)
      : null;

  return {
    fileLink: options.fileLink,
    kind: 'loop',
    label: resolveFileLinkLabel(options),
    loop: options.loop,
    message: !options.source
      ? MISSING_LOOP_SOURCE_MESSAGE
      : options.source.availability.status === 'available'
        ? undefined
        : (options.source.availability.message ??
          DEFAULT_UNAVAILABLE_LOOP_MESSAGE),
    playableItem,
    source: options.source,
    // The bracket leads so its times survive truncation; the parent track
    // follows because loops keep their source context in every Files and
    // result view (`mobile-library-organization`).
    supportingLabel: compact([
      formatSavedLoopBracketLabel(options.loop),
      options.loop.transform
        ? formatTransformLabel(options.loop.transform)
        : undefined,
      options.source?.name ?? options.loop.sourceName,
    ]).join(ROW_META_SEPARATOR),
  };
};

/**
 * Total running time of a playlist, or `undefined` when any item's duration
 * is unknown (a partial total would read as the real one).
 */
export const sumPlaylistDurationMs = (options: {
  loopsById: ReadonlyMap<
    string,
    Pick<NamedLoop, 'endMs' | 'startMs' | 'transform'>
  >;
  playlist: Pick<Playlist, 'items'>;
  sourcesById: ReadonlyMap<
    string,
    Pick<DriveLibrarySource, 'adjustment' | 'durationMs'>
  >;
}) => {
  let totalMs = 0;

  for (const item of options.playlist.items) {
    const itemMs =
      item.kind === 'loop' && item.loopId
        ? (() => {
            const loop = options.loopsById.get(item.loopId);

            return loop ? getLoopDisplayDurationMs(loop) : undefined;
          })()
        : (() => {
            const source = options.sourcesById.get(item.sourceId);

            return source ? getSourceDisplayDurationMs(source) : undefined;
          })();

    if (itemMs === undefined) {
      return undefined;
    }

    totalMs += itemMs;
  }

  return totalMs;
};

export const buildPlaylistRow = (options: {
  entityNameByKey: LibraryFilesEntityNameByKey;
  fileLink: RehearsalLibraryFileLinkNode;
  playlist: Playlist;
  totalDurationMs?: number;
}): LibraryFilesPlaylistRow => {
  const parts = compact([
    PLAYLIST_KIND_LABEL,
    formatPluralizedItemCount(options.playlist.items.length),
    options.playlist.items.length > 0
      ? formatLengthLabel(options.totalDurationMs)
      : undefined,
  ]);

  return {
    fileLink: options.fileLink,
    kind: 'playlist',
    label: resolveFileLinkLabel(options),
    playlist: options.playlist,
    supportingLabel: parts.join(ROW_META_SEPARATOR),
  };
};

export const buildCompositeRow = (options: {
  composite: CompositeTrack;
  entityNameByKey: LibraryFilesEntityNameByKey;
  fileLink: RehearsalLibraryFileLinkNode;
  savedSources: readonly DriveLibrarySource[];
}): LibraryFilesCompositeRow => {
  const libraryRow = buildCompositeLibraryRow(options.composite, {
    sources: options.savedSources,
  });

  return {
    composite: options.composite,
    fileLink: options.fileLink,
    kind: 'composite',
    label: resolveFileLinkLabel(options),
    message: libraryRow.isPlayable ? undefined : libraryRow.meta,
    playableItem: resolveCompositePlayableItem(options.composite, {
      sources: options.savedSources,
    }),
    supportingLabel: compact([libraryRow.badge, libraryRow.meta]).join(
      ROW_META_SEPARATOR,
    ),
  };
};

export const buildSheetMusicRow = (options: {
  entityNameByKey: LibraryFilesEntityNameByKey;
  fileLink: RehearsalLibraryFileLinkNode;
  sheetMusic: LibrarySheetMusic;
}): LibraryFilesSheetMusicRow => ({
  fileLink: options.fileLink,
  kind: 'sheet-music',
  label: resolveFileLinkLabel(options),
  sheetMusic: options.sheetMusic,
  supportingLabel: [
    SHEET_MUSIC_KIND_LABEL,
    describeSheetMusicRow(options.sheetMusic.source).detail,
  ].join(ROW_META_SEPARATOR),
});
