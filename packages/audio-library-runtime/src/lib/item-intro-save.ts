import {
  normalizeItemIntro,
  type DriveAudioSource,
  type NamedLoop,
} from '@org/audio-library-models';
import { omit } from 'es-toolkit/compat';

import { writeStoredCollection } from './practice-repository-storage';

type IntroRepository = {
  listLoops(ownerId: string): Promise<NamedLoop[]>;
  listSources(ownerId: string): Promise<DriveAudioSource[]>;
};

/**
 * Sets or removes one track's intro (track-lead-in task 4.1). The intro is
 * normalized against the track's duration first, so a value from the `Intro`
 * sheet is clamped like a stored one; `null`, or an intro with nothing usable
 * left, removes the field. Other fields stay as they are, and an unknown
 * track id leaves the library untouched.
 */
export const saveSourceIntroToRepository = async (
  repository: IntroRepository,
  ownerId: string,
  sourceId: string,
  intro: unknown,
): Promise<DriveAudioSource[]> => {
  const sources = await repository.listSources(ownerId);
  const target = sources.find((source) => source.id === sourceId);

  if (!target) {
    return sources;
  }

  const normalized = normalizeItemIntro(intro, {
    durationMs: target.durationMs,
    kind: 'track',
  });
  const nextSources = sources.map((source) => {
    if (source.id !== sourceId) {
      return source;
    }

    const withoutIntro = omit(source, ['intro']);

    return normalized ? { ...withoutIntro, intro: normalized } : withoutIntro;
  });

  await writeStoredCollection('sources', ownerId, nextSources);

  return nextSources;
};

/**
 * Sets or removes one loop's own intro, as `saveSourceIntroToRepository`
 * does for a track. A loop has no trim, so a `trimStartMs` is dropped.
 */
export const saveLoopIntroToRepository = async (
  repository: IntroRepository,
  ownerId: string,
  loopId: string,
  intro: unknown,
): Promise<NamedLoop[]> => {
  const loops = await repository.listLoops(ownerId);

  if (!loops.some((loop) => loop.id === loopId)) {
    return loops;
  }

  const normalized = normalizeItemIntro(intro, { kind: 'loop' });
  const nextLoops = loops.map((loop) => {
    if (loop.id !== loopId) {
      return loop;
    }

    const withoutIntro = omit(loop, ['intro']);

    return normalized ? { ...withoutIntro, intro: normalized } : withoutIntro;
  });

  await writeStoredCollection('loops', ownerId, nextLoops);

  return nextLoops;
};
