import { uniq } from 'es-toolkit';

import {
  AgentToolError,
  readChoice,
  readCount,
  readText,
  type AgentTool,
} from './agent-tool';
import type { AgentItemKind } from './item-refs';
import { listSearchableItems, type SearchableItem } from './library-items';

export const MAX_FOUND_ITEMS = 50;
const ITEM_KINDS: readonly AgentItemKind[] = [
  'track',
  'loop',
  'playlist',
  'composite',
];
const PATH_END = ' / ';

const normalize = (text: string) => text.trim().toLocaleLowerCase();

const isInFolder = ({ folderPaths }: SearchableItem, folder: string) =>
  folderPaths
    .map(normalize)
    .some((path) => path === folder || path.endsWith(PATH_END + folder));

/** Refuses a tag or folder the library does not have, naming those it does. */
const checkKnown = (
  what: 'folder' | 'tag',
  wanted: string,
  known: readonly string[],
  isKnown: boolean,
) => {
  if (!isKnown) {
    const shown = known.slice(0, MAX_FOUND_ITEMS);

    throw new AgentToolError(
      known.length === 0
        ? `No ${what} is called "${wanted}". The library has no ${what}s with items in them.`
        : `No ${what} is called "${wanted}". ${
            shown.length < known.length ? 'Some' : 'The'
          } ${what}s in the library: ${shown.join('; ')}.`,
    );
  }
};

export const findItemsTool: AgentTool = {
  name: 'find_items',
  description:
    "Lists tracks, loops, playlists and composites in the user's Choir LMS library, with the ref the other tools take. Use it to look something up or to see what the library holds. A composite is several tracks played together as one mix.",
  inputSchema: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Part of the name.' },
      kind: { type: 'string', enum: [...ITEM_KINDS] },
      tag: { type: 'string', description: 'A tag the items have.' },
      folder: {
        type: 'string',
        description:
          'A folder the items are in, directly or in a folder inside it, by its name or its path.',
      },
      skip: {
        type: 'integer',
        minimum: 0,
        default: 0,
        description:
          'How many matches to pass over, to read on in a long list.',
      },
    },
  },
  permission: 'look',
  readOnly: true,
  prepare: (input) => {
    const name = readText(input, 'name');
    const kind = readChoice(input, 'kind', ITEM_KINDS);
    const tag = readText(input, 'tag');
    const folder = readText(input, 'folder');
    const skip = readCount(input, 'skip') ?? 0;

    return ({ library }) => {
      const all = listSearchableItems(library);

      if (tag !== undefined) {
        const tags = uniq(all.flatMap(({ item }) => item.tags)).sort();

        checkKnown(
          'tag',
          tag,
          tags,
          tags.some((known) => normalize(known) === normalize(tag)),
        );
      }

      if (folder !== undefined) {
        checkKnown(
          'folder',
          folder,
          uniq(all.flatMap(({ folderPaths }) => folderPaths)).sort(),
          all.some((entry) => isInFolder(entry, normalize(folder))),
        );
      }

      const matches = all.filter(
        (entry) =>
          (kind === undefined || entry.item.kind === kind) &&
          (name === undefined ||
            [entry.item.name, ...entry.otherNames].some((candidate) =>
              normalize(candidate).includes(normalize(name)),
            )) &&
          (tag === undefined ||
            entry.item.tags.some(
              (candidate) => normalize(candidate) === normalize(tag),
            )) &&
          (folder === undefined || isInFolder(entry, normalize(folder))),
      );
      const items = matches
        .slice(skip, skip + MAX_FOUND_ITEMS)
        .map(({ item }) => item);

      return {
        items,
        total: matches.length,
        more: Math.max(0, matches.length - skip - items.length),
      };
    };
  },
};
