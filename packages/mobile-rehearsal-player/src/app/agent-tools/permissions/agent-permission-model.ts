import type { AppIconName } from '../../components/app-icon/model';

/**
 * What AI agents in this browser may do, asked for separately (agent-access
 * Decision 10): `look` sees the library and controls playback, `add` makes
 * loops, markers and playlists. Adding needs looking.
 */
export type AgentPermission = 'look' | 'add';

/** An answer the app keeps. Without one it asks the next time an agent calls. */
export type AgentPermissionAnswer = 'allowed' | 'refused';

export type AgentPermissionAnswers = Partial<
  Record<AgentPermission, AgentPermissionAnswer>
>;

/** What an agent's call has to be allowed, in the order it is asked. */
export const REQUIRED_PERMISSIONS: Record<
  AgentPermission,
  readonly AgentPermission[]
> = {
  look: ['look'],
  add: ['look', 'add'],
};

type AgentPermissionCopy = {
  lead: string;
  note: string;
  points: ReadonlyArray<{ icon: AppIconName; text: string }>;
  settingsDetail: string;
  settingsTitle: string;
  title: string;
};

export const AGENT_PERMISSION_COPY: Record<
  AgentPermission,
  AgentPermissionCopy
> = {
  look: {
    title: 'Let AI agents see your library?',
    lead: 'An AI agent in this browser wants to use Choir LMS. If you allow it, agents can:',
    points: [
      {
        icon: 'music-note-multiple-outline',
        text: 'See the names, folders and tags of your tracks, loops, playlists and composites',
      },
      {
        icon: 'play-circle-outline',
        text: 'Play them, pause, and change speed or pitch',
      },
    ],
    note: 'The agent’s maker receives what it sees. Lyrics, audio and your Google account are never included. You can change this under “Settings”, then “Agent tools”.',
    settingsTitle: 'See your library and control playback',
    settingsDetail:
      'Names, folders and tags, and what is playing. Never lyrics, audio or your Google account.',
  },
  add: {
    title: 'Let AI agents add to your library?',
    lead: 'An AI agent in this browser wants to add something. If you allow it, agents can:',
    points: [
      { icon: 'repeat', text: 'Make loops and markers on your tracks' },
      { icon: 'playlist-plus', text: 'Make playlists and add items to them' },
    ],
    note: 'They can’t delete, rename, share or import anything. You can change this under “Settings”, then “Agent tools”.',
    settingsTitle: 'Add loops, markers and playlists',
    settingsDetail: 'Agents can’t delete, rename, share or import.',
  },
};

export const AGENT_PERMISSION_ACTIONS = {
  allow: 'Allow',
  refuse: 'Don’t allow',
} as const;

export const AGENT_TOOLS_SETTINGS_COPY = {
  body: 'Some browsers have an AI agent that can use the page you have open. Choir LMS asks you before an agent first uses it, and your answers apply to every agent in this browser.',
  settingsSummary: 'What AI agents in this browser may do here',
  settingsTitle: 'Agent tools',
} as const;

const isAnswer = (value: unknown): value is AgentPermissionAnswer =>
  value === 'allowed' || value === 'refused';

/** Reads the stored answers; anything it does not know is asked again. */
export const parseAgentPermissionAnswers = (
  value: unknown,
): AgentPermissionAnswers => {
  if (typeof value !== 'object' || value === null) {
    return {};
  }

  const { add, look } = value as Record<string, unknown>;

  return {
    ...(isAnswer(look) ? { look } : {}),
    ...(isAnswer(add) ? { add } : {}),
  };
};
