import { AgentToolError } from './agent-tool';
import type { AgentLibrary } from './agent-tool-context';
import { agentItemRefs, type AgentItemKind } from './item-refs';
import {
  listSearchableItems,
  normalizeName,
  type AgentItem,
  type SearchableItem,
} from './library-items';

const MAX_CHOICES = 10;

export type ResolvedItem = {
  id: string;
  item: AgentItem;
  kind: AgentItemKind;
};

/** Where to find it, so an agent can tell two items with one name apart. */
const describeChoice = ({ item }: SearchableItem) => {
  const place = item.loopOf ? `of ${String(item.loopOf)}` : item.folders[0];

  return `${item.ref} (${item.kind} "${item.name}"${place ? `, ${place}` : ''})`;
};

const listChoices = (entries: readonly SearchableItem[]) =>
  entries.slice(0, MAX_CHOICES).map(describeChoice).join('; ');

const hasName = (entry: SearchableItem, isWanted: (name: string) => boolean) =>
  [entry.item.name, ...entry.otherNames].map(normalizeName).some(isWanted);

const formatKinds = (kinds: readonly AgentItemKind[]) =>
  kinds.map((kind) => `${kind}s`).join(', ');

/** One wanted item, or what is wrong with it. */
const resolveOne = (
  wanted: string,
  all: readonly SearchableItem[],
  kinds: readonly AgentItemKind[],
): ResolvedItem | string => {
  const name = normalizeName(wanted);
  const byRef = all.filter(({ item }) => item.ref === wanted);
  const named =
    byRef.length > 0
      ? byRef
      : all.filter((entry) => hasName(entry, (known) => known === name));
  const usable = named.filter(({ item }) => kinds.includes(item.kind));

  if (named.length === 0) {
    if (agentItemRefs.find(wanted)) {
      return `"${wanted}" is no longer in the library.`;
    }

    const similar = all.filter(
      (entry) =>
        kinds.includes(entry.item.kind) &&
        hasName(entry, (known) => known.includes(name)),
    );

    return similar.length === 0
      ? `Nothing in the library is called "${wanted}". find_items lists what there is.`
      : `Nothing is called exactly "${wanted}". Similar: ${listChoices(similar)}.`;
  }

  if (usable.length === 0) {
    return `"${wanted}" is a ${named[0].item.kind}, and this takes only ${formatKinds(kinds)}.`;
  }

  if (usable.length > 1) {
    return `"${wanted}" fits more than one item: ${listChoices(usable)}. Use the ref.`;
  }

  const [{ item }] = usable;
  const id = agentItemRefs.find(item.ref)?.id ?? '';

  return { id, item, kind: item.kind };
};

/**
 * Finds each item by its ref or its name. Every entry is looked at before the
 * tool changes anything, so one answer names everything that is wrong.
 */
export const resolveItems = (
  library: AgentLibrary,
  wanted: readonly string[],
  kinds: readonly AgentItemKind[],
): ResolvedItem[] => {
  const all = listSearchableItems(library);
  const results = wanted.map((entry) => resolveOne(entry, all, kinds));
  const problems = results.filter((result) => typeof result === 'string');

  if (problems.length > 0) {
    throw new AgentToolError([...problems, 'Nothing was done.'].join(' '));
  }

  return results.filter((result) => typeof result !== 'string');
};
