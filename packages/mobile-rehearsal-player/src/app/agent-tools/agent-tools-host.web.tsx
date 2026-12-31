import { useEffect, useRef } from 'react';
import { useWebMCP } from 'use-webmcp-tool';

import type { AgentToolsHostProps } from './agent-tools-host';
import { AgentPermissionSheet } from './permissions/agent-permission-sheet';
import {
  agentPermissionStore,
  useAgentPermissions,
} from './permissions/agent-permission-store';
import { createTurns, runAgentTool } from './run-agent-tool';
import { AGENT_TOOLS } from './tools';
import type { AgentTool } from './tools/agent-tool';
import type { AgentToolContext } from './tools/agent-tool-context';

const takeTurn = createTurns();

type RegisteredAgentToolProps = {
  getContext: () => AgentToolContext;
  tool: AgentTool;
};

/**
 * Offers one tool to the browser. The package does nothing in a browser
 * without WebMCP, and turns a thrown error into an answer the agent can read.
 */
const RegisteredAgentTool = ({
  getContext,
  tool,
}: RegisteredAgentToolProps) => {
  useWebMCP({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
    annotations: {
      readOnlyHint: tool.readOnly,
      // Names come from files and from other people.
      untrustedContentHint: true,
    },
    execute: (input: unknown, options?: { signal?: AbortSignal }) =>
      runAgentTool({
        getContext,
        input,
        permissions: agentPermissionStore,
        signal: options?.signal,
        takeTurn,
        tool,
      }),
  });

  return null;
};

/** Offers the page's tools to an AI agent in the browser, and asks the user first. */
export const AgentToolsHost = ({ library, playback }: AgentToolsHostProps) => {
  const contextRef = useRef<AgentToolContext>({ library, playback });
  const { asking } = useAgentPermissions();

  useEffect(() => {
    contextRef.current = { library, playback };
  });

  return (
    <>
      {AGENT_TOOLS.map((tool) => (
        <RegisteredAgentTool
          getContext={() => contextRef.current}
          key={tool.name}
          tool={tool}
        />
      ))}
      {asking ? (
        <AgentPermissionSheet
          onAnswer={(answer) => {
            void agentPermissionStore.set(asking, answer);
          }}
          onDismiss={() => agentPermissionStore.dismiss(asking)}
          permission={asking}
        />
      ) : null}
    </>
  );
};
