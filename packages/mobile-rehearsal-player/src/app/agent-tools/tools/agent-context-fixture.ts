import type { AgentTool } from './agent-tool';
import type {
  AgentLibrary,
  AgentPlayback,
  AgentToolContext,
} from './agent-tool-context';

const refuse = () => {
  throw new Error('This test did not expect the app to be changed.');
};

/** Test helper: an app with nothing in it, where every change is a failure. */
export const buildAgentContext = ({
  library = {},
  playback = {},
}: {
  library?: Partial<AgentLibrary>;
  playback?: Partial<AgentPlayback>;
} = {}): AgentToolContext => ({
  library: {
    addMarker: refuse,
    composites: [],
    createPlaylist: refuse,
    isLoading: false,
    loops: [],
    markersFor: () => [],
    measureDuration: async () => null,
    ownerSources: library.sources ?? [],
    playlists: [],
    saveLoop: refuse,
    sources: [],
    tree: null,
    updatePlaylist: refuse,
    ...library,
  },
  playback: {
    activePlayableItem: null,
    activePlaylistSession: null,
    isIntroPlaying: () => false,
    isPreparing: false,
    issue: null,
    pauseActivePlayback: refuse,
    playPlayableItem: refuse,
    playbackState: undefined,
    progress: { position: 0 },
    queuePlayableItemsNext: refuse,
    queuePlayableItemsUpNext: refuse,
    seekActivePlaybackToPosition: refuse,
    shaping: {
      canShapePitch: true,
      effective: { pitchSemitones: 0, speedMultiplier: 1 },
      onSetPitchSemitones: refuse,
      onSetSpeedMultiplier: refuse,
    },
    skipToNextItem: refuse,
    skipToPreviousItem: refuse,
    toggleActivePlayback: refuse,
    toggleItemQueuePlayback: refuse,
    togglePlaylistPlayback: refuse,
    ...playback,
  },
});

type Overrides = Parameters<typeof buildAgentContext>[0];

/** Test helper: one call against an app that does not change. */
export const runTool = (
  tool: AgentTool,
  input: Record<string, unknown>,
  overrides?: Overrides,
) => {
  const context = buildAgentContext(overrides);

  return tool.prepare(input)(context, () => context);
};

/**
 * Test helper: an app whose state the test's own actions change, as the
 * screens change after a save or a start.
 */
export const createTestApp = (
  build: (update: {
    library: (change: Partial<AgentLibrary>) => void;
    playback: (change: Partial<AgentPlayback>) => void;
  }) => Overrides,
) => {
  let context = buildAgentContext();

  context = buildAgentContext(
    build({
      library: (change) => {
        context = { ...context, library: { ...context.library, ...change } };
      },
      playback: (change) => {
        context = { ...context, playback: { ...context.playback, ...change } };
      },
    }),
  );

  return {
    read: () => context,
    run: async (tool: AgentTool, input: Record<string, unknown>) =>
      tool.prepare(input)(context, () => context),
  };
};
