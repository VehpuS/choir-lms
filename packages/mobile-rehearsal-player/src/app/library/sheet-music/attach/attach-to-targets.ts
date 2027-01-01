import type { AttachTarget } from './attach-targets';

/**
 * Links the file to each chosen track and composite, one after another: they
 * are written to the same stored lists. One that fails leaves the others.
 */
export const attachToTargets = async (
  targets: readonly AttachTarget[],
  write: {
    toComposite: (id: string) => Promise<unknown>;
    /** False when the track could not be changed. */
    toTrack: (id: string) => Promise<boolean>;
  },
): Promise<{ added: AttachTarget[]; failed: AttachTarget[] }> => {
  const added: AttachTarget[] = [];
  const failed: AttachTarget[] = [];

  for (const target of targets) {
    const wasAdded = await (
      target.kind === 'track'
        ? write.toTrack(target.id)
        : write.toComposite(target.id).then(() => true)
    ).catch(() => false);

    (wasAdded ? added : failed).push(target);
  }

  return { added, failed };
};
