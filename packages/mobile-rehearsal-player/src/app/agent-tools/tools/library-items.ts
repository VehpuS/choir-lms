import {
  getFolderAncestorPath,
  indexRehearsalLibraryFolders,
  isYouTubeSource,
  type RehearsalLibraryFoldersById,
} from '@org/audio-library-models';
import { compact, groupBy, uniq } from 'es-toolkit';

import type { AgentLibrary } from './agent-tool-context';
import { agentItemRefs, type AgentItemKind } from './item-refs';

const MS_PER_SECOND = 1000;

/** Names are compared without case or outer spaces. */
export const normalizeName = (text: string) => text.trim().toLocaleLowerCase();

export const toSeconds = (milliseconds: number) =>
  Math.round(milliseconds) / MS_PER_SECOND;

/** What an agent is told about an item: names, times, folders and tags. */
export type AgentItem = {
  folders: string[];
  kind: AgentItemKind;
  name: string;
  ref: string;
  tags: string[];
} & Record<string, unknown>;

/** An item with what a search needs and an agent does not get. */
export type SearchableItem = {
  item: AgentItem;
  /** Names it is filed under that differ from its own. */
  otherNames: string[];
  /** The path of every folder it is in, and of those folders' parents. */
  folderPaths: string[];
};

type Entity = {
  details: Record<string, unknown>;
  id: string;
  kind: AgentItemKind;
  name: string;
  tags?: readonly string[];
};

const listEntities = (library: AgentLibrary): Entity[] => [
  ...library.sources.map((source): Entity => {
    const { adjustment, durationMs, id, name, tags } = source;

    return {
      details: {
        ...(durationMs === undefined
          ? {}
          : { lengthSeconds: toSeconds(durationMs) }),
        playsFrom: isYouTubeSource(source) ? 'YouTube' : 'Google Drive',
        ...(adjustment
          ? {
              adjustedFrom: adjustment.sourceName,
              pitchSemitones: adjustment.transform.pitchSemitones,
              speed: adjustment.transform.speedMultiplier,
            }
          : {}),
      },
      id,
      kind: 'track',
      name,
      tags,
    };
  }),
  ...library.loops.map(
    ({ endMs, id, name, sourceName, startMs, tags }): Entity => ({
      details: {
        endSeconds: toSeconds(endMs),
        loopOf: sourceName,
        startSeconds: toSeconds(startMs),
      },
      id,
      kind: 'loop',
      name,
      tags,
    }),
  ),
  ...library.playlists.map(
    ({ id, items, name, tags }): Entity => ({
      details: { itemCount: items.length },
      id,
      kind: 'playlist',
      name,
      tags,
    }),
  ),
  ...library.composites.map(
    ({ id, name, stems }): Entity => ({
      details: { stemCount: stems.length },
      id,
      kind: 'composite',
      name,
    }),
  ),
];

const PATH_SEPARATOR = ' / ';

/** `Library / Concerts`, then `Library`: the folder's path and its parents'. */
const listFolderPaths = (
  folderId: string,
  foldersById: RehearsalLibraryFoldersById,
): string[] => {
  const names = getFolderAncestorPath(folderId, foldersById).map(
    ({ name }) => name,
  );

  return names
    .map((_, index) => names.slice(0, index + 1).join(PATH_SEPARATOR))
    .reverse();
};

/** Everything in the library an agent can be told about, in Files' own terms. */
export const listSearchableItems = (
  library: AgentLibrary,
): SearchableItem[] => {
  const foldersById = indexRehearsalLibraryFolders(library.tree?.folders ?? []);
  const linksByEntity = groupBy(
    library.tree?.fileLinks ?? [],
    ({ entityId, entityKind }) => `${entityKind} ${entityId}`,
  );

  return listEntities(library).map(({ details, id, kind, name, tags }) => {
    const links = linksByEntity[`${kind} ${id}`] ?? [];
    const pathsByLink = links.map(({ parentFolderId }) =>
      listFolderPaths(parentFolderId, foldersById),
    );

    return {
      folderPaths: uniq(pathsByLink.flat()),
      item: {
        ref: agentItemRefs.refFor(kind, id),
        kind,
        name,
        folders: uniq(compact(pathsByLink.map(([path]) => path))),
        tags: [...(tags ?? [])],
        ...details,
      },
      otherNames: uniq(
        compact(links.map(({ visibleName }) => visibleName)),
      ).filter((visibleName) => visibleName !== name),
    };
  });
};
