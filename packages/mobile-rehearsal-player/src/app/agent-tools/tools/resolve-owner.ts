import {
  getCompositeLibraryDurationMs,
  getStemTrackId,
  type DriveAudioSource,
} from '@org/audio-library-models';
import { compact, delay } from 'es-toolkit';

import { AgentToolError } from './agent-tool';
import type { AgentLibrary, AgentToolContext } from './agent-tool-context';
import { toSeconds } from './library-items';
import { resolveItems, type ResolvedItem } from './resolve-items';

/** Reading a length downloads the file, unless it is on the device already. */
const MEASURE_TIMEOUT_MS = 30_000;

export type AgentOwner = ResolvedItem & { source: DriveAudioSource };

const measure = async (library: AgentLibrary, source: DriveAudioSource) => {
  const timer = new AbortController();

  try {
    return await Promise.race([
      library.measureDuration(source),
      delay(MEASURE_TIMEOUT_MS, { signal: timer.signal }).then(() => null),
    ]);
  } catch {
    return null;
  } finally {
    timer.abort();
  }
};

/** A composite's length, once each of its tracks has one. */
const readCompositeDuration = async (library: AgentLibrary, id: string) => {
  const composite = library.composites.find((candidate) => candidate.id === id);

  if (!composite) {
    return undefined;
  }

  const trackIds = compact(composite.stems.map(getStemTrackId));
  const tracks = await Promise.all(
    library.sources
      .filter((source) => trackIds.includes(source.id))
      .map(async (source) => ({
        ...source,
        durationMs:
          source.durationMs ?? (await measure(library, source)) ?? undefined,
      })),
  );

  return tracks.every(({ durationMs }) => durationMs !== undefined)
    ? getCompositeLibraryDurationMs(composite, { sources: tracks })
    : undefined;
};

/**
 * The track or composite a loop or marker goes on, with its length. The
 * library can hold a track it has no length for yet. The app then reads it
 * from the file, which the user neither sees nor hears.
 */
export const resolveOwner = async (
  { library, playback }: AgentToolContext,
  wanted: string,
): Promise<AgentOwner> => {
  const [resolved] = resolveItems(library, [wanted], ['track', 'composite']);
  const source = library.ownerSources.find(({ id }) => id === resolved.id);
  const active = playback.activePlayableItem?.source;

  if (!source) {
    throw new AgentToolError(
      `"${resolved.item.name}" is no longer in the library. Nothing was done.`,
    );
  }

  const durationMs =
    resolved.kind === 'composite'
      ? await readCompositeDuration(library, source.id)
      : (source.durationMs ??
        (active?.id === source.id ? active.durationMs : undefined) ??
        (await measure(library, source)) ??
        undefined);

  return { ...resolved, source: { ...source, durationMs } };
};

/**
 * Refuses a time past the end. Without a length (a YouTube video that has not
 * been opened, or Drive out of reach) the time is taken as given.
 */
export const checkWithinLength = (
  { item, source: { durationMs } }: AgentOwner,
  timeMs: number,
) => {
  if (durationMs !== undefined && timeMs > durationMs) {
    throw new AgentToolError(
      `"${item.name}" is only ${toSeconds(durationMs)} seconds long. Nothing was done.`,
    );
  }
};

/** Tells the agent when `checkWithinLength` had nothing to go by. */
export const describeUnchecked = ({ item, source }: AgentOwner) =>
  source.durationMs === undefined
    ? {
        note: `The length of "${item.name}" could not be read, so the times were not checked against it.`,
      }
    : {};
