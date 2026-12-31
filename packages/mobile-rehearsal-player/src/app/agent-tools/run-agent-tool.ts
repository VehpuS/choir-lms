import type {
  AgentPermission,
  AgentPermissionAnswer,
} from './permissions/agent-permission-model';
import type {
  AgentPermissionOutcome,
  AgentPermissionStore,
} from './permissions/agent-permission-store';
import { AgentToolError, type AgentTool } from './tools/agent-tool';
import type { AgentToolContext } from './tools/agent-tool-context';

const WHERE_TO_CHANGE =
  'They can change that in Choir LMS, under “Settings”, then “Agent tools”.';

const REFUSALS: Record<AgentPermission, string> = {
  look: `The user has not allowed agents to see this library or control playback. ${WHERE_TO_CHANGE}`,
  add: `The user has not allowed agents to add loops, markers or playlists. ${WHERE_TO_CHANGE}`,
};

const describeNoPermission = ({
  outcome,
  permission,
}: {
  outcome: Exclude<AgentPermissionOutcome['outcome'], 'allowed'>;
  permission: AgentPermission;
}) =>
  outcome === ('refused' satisfies AgentPermissionAnswer)
    ? REFUSALS[permission]
    : 'The user closed the question in Choir LMS without answering it, so nothing was done. Ask them before you try again.';

type RunOptions = {
  /** Read after the user has answered, so the call sees the current screen. */
  getContext: () => AgentToolContext;
  input: unknown;
  permissions: Pick<AgentPermissionStore, 'request'>;
  signal?: AbortSignal;
  tool: AgentTool;
};

/** One call: check the input, wait for the user's permission, then do it. */
export const runAgentTool = async ({
  getContext,
  input,
  permissions,
  signal,
  tool,
}: RunOptions): Promise<unknown> => {
  const run = tool.prepare((input ?? {}) as Record<string, unknown>);
  const { outcome, permission } = await permissions.request(
    tool.permission,
    signal,
  );

  if (outcome !== 'allowed') {
    throw new AgentToolError(describeNoPermission({ outcome, permission }));
  }

  const context = getContext();

  if (context.library.isLoading) {
    throw new AgentToolError(
      'The library is still loading. Try again in a moment.',
    );
  }

  return run(context);
};
