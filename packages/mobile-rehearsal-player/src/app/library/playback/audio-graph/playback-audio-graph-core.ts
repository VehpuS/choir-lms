/**
 * The page's one playback audio graph (track-lead-in design, "Decided after
 * spike 1.1"): a single AudioContext shared by the pitch shifter and the
 * lead-in, and the media element's single route into it. An element can be
 * routed with `createMediaElementSource` only once, and the route is
 * permanent, so whoever routes it first (pitch, or a lead-in in Chromium) does
 * it here and the other finds it.
 *
 * The route is source → dry → output → destination. `dry` is the direct path
 * the pitch shifter crossfades against its pitch path; `output` carries
 * everything the element plays, and the lead-in closes it as the gate for an
 * early start.
 */

type GainLike = {
  connect: (destination: never) => unknown;
  gain: { value: number };
};

type SourceNodeLike = {
  connect: (destination: never) => unknown;
  disconnect: (destination: never) => unknown;
};

export type PlaybackGraphContextLike = {
  createGain: () => GainLike;
  createMediaElementSource: (element: never) => SourceNodeLike;
  destination: unknown;
};

export type ElementRoute<Context extends PlaybackGraphContextLike> = {
  source: ReturnType<Context['createMediaElementSource']>;
  /** The direct path, at full level unless pitch has faded to its own. */
  dry: ReturnType<Context['createGain']>;
  /** All of the element's audio, before the destination: the lead-in gate. */
  output: ReturnType<Context['createGain']>;
};

export type PlaybackAudioGraph<
  Context extends PlaybackGraphContextLike,
  Element extends object,
> = {
  /** The shared context, created on first use. */
  getContext: () => Context;
  /** The context if something already created it; never creates one. */
  peekContext: () => Context | null;
  /** The element's route, if it has one. */
  routeOf: (element: Element) => ElementRoute<Context> | null;
  /** Routes the element (once; later calls return the same route). */
  routeElement: (element: Element) => ElementRoute<Context>;
};

export const createPlaybackAudioGraph = <
  Context extends PlaybackGraphContextLike,
  Element extends object,
>(dependencies: {
  createAudioContext: () => Context;
}): PlaybackAudioGraph<Context, Element> => {
  let context: Context | null = null;
  const routes = new WeakMap<Element, ElementRoute<Context>>();

  const getContext = () => {
    context ??= dependencies.createAudioContext();

    return context;
  };

  return {
    getContext,
    peekContext: () => context,
    routeOf: (element) => routes.get(element) ?? null,
    routeElement: (element) => {
      const existing = routes.get(element);

      if (existing) {
        return existing;
      }

      const audio = getContext();
      const output = audio.createGain() as ElementRoute<Context>['output'];
      const dry = audio.createGain() as ElementRoute<Context>['dry'];

      output.gain.value = 1;
      dry.gain.value = 1;
      output.connect(audio.destination as never);
      dry.connect(output as never);

      // Last, after everything that could throw: it reroutes the element for
      // good, so a failure after it would leave the element silent.
      const source = audio.createMediaElementSource(
        element as never,
      ) as ElementRoute<Context>['source'];

      source.connect(dry as never);

      const route = { dry, output, source };

      routes.set(element, route);

      return route;
    },
  };
};
