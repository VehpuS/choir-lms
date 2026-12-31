import type { RehearsalLibraryEntityKind } from '@org/audio-library-models';

export type AgentItemKind = RehearsalLibraryEntityKind;

/**
 * Short names for library items, such as `track-3`, that an agent can hand
 * back. The ids behind them can contain Google Drive file ids, which agents
 * do not get. A ref lasts until the app is reloaded.
 */
export const createAgentItemRefs = () => {
  const refByKey = new Map<string, string>();
  const itemByRef = new Map<string, { id: string; kind: AgentItemKind }>();

  return {
    find: (ref: string) => itemByRef.get(ref),
    refFor: (kind: AgentItemKind, id: string): string => {
      const key = `${kind} ${id}`;
      const known = refByKey.get(key);

      if (known) {
        return known;
      }

      const ref = `${kind}-${refByKey.size + 1}`;

      refByKey.set(key, ref);
      itemByRef.set(ref, { id, kind });

      return ref;
    },
  };
};

export const agentItemRefs = createAgentItemRefs();
