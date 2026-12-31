import type { ComponentType } from 'react';

import type { AgentToolContext } from './tools/agent-tool-context';

export type AgentToolsHostProps = AgentToolContext;

/** Native apps have no browser agent, so there is nothing to register. */
export const AgentToolsHost: ComponentType<AgentToolsHostProps> = () => null;
