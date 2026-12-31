import type { DriveAudioSource } from '@org/audio-library-models';

import { AgentToolError } from './agent-tool';
import type { AgentToolContext } from './agent-tool-context';
import { toSeconds } from './library-items';
import { resolveItems, type ResolvedItem } from './resolve-items';

export type AgentOwner = ResolvedItem & {
  source: DriveAudioSource & { durationMs: number };
};

/**
 * The track or composite a loop or marker goes on, with its length. A track's
 * length is unknown until it has been opened once, and then the app could not
 * tell a time past the end.
 */
export const resolveOwner = (
  { library, playback }: AgentToolContext,
  wanted: string,
): AgentOwner => {
  const [resolved] = resolveItems(library, [wanted], ['track', 'composite']);
  const { name } = resolved.item;
  const source = library.ownerSources.find(({ id }) => id === resolved.id);
  const active = playback.activePlayableItem?.source;
  const durationMs =
    source?.durationMs ??
    (active?.id === resolved.id ? active.durationMs : undefined);

  if (!source || durationMs === undefined) {
    throw new AgentToolError(
      `The length of "${name}" is not known until it has played once. Play it with play_items, then try again. Nothing was done.`,
    );
  }

  return { ...resolved, source: { ...source, durationMs } };
};

export const checkWithinLength = (
  { item, source }: AgentOwner,
  timeMs: number,
) => {
  if (timeMs > source.durationMs) {
    throw new AgentToolError(
      `"${item.name}" is only ${toSeconds(source.durationMs)} seconds long. Nothing was done.`,
    );
  }
};
