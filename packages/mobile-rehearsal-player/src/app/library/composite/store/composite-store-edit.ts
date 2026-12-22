import type { CompositeTrack } from '@org/audio-library-models';

type CompositeEditOptions = {
  update: (
    change: (composites: CompositeTrack[]) => CompositeTrack[],
  ) => Promise<CompositeTrack[]>;
  publish: (composites: readonly CompositeTrack[]) => void;
  onStemsChanged?: (
    before: CompositeTrack,
    after: CompositeTrack,
  ) => Promise<void>;
};

/**
 * Edits one composite in storage and publishes the result. An edit marked as
 * a stems change (one that can change the composite's length) awaits
 * `onStemsChanged` with the composite before and after, ahead of publishing,
 * when the edit changed anything; its failure is ignored.
 */
export const createCompositeEdit =
  (options: CompositeEditOptions) =>
  async (
    compositeId: string,
    change: (composite: CompositeTrack) => CompositeTrack,
    stemsChange = false,
  ): Promise<void> => {
    let edited: [CompositeTrack, CompositeTrack] | undefined;
    const next = await options.update((composites) =>
      composites.map((composite) => {
        if (composite.id !== compositeId) {
          return composite;
        }

        const after = change(composite);

        edited = [composite, after];

        return after;
      }),
    );

    if (stemsChange && edited && edited[0] !== edited[1]) {
      await options.onStemsChanged?.(...edited).catch(() => undefined);
    }

    options.publish(next);
  };
