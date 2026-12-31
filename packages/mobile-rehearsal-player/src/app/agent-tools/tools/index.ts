import type { AgentTool } from './agent-tool';
import { findItemsTool } from './find-items';
import { getPlaybackTool } from './get-playback';

/**
 * Every tool the page offers. Nothing here deletes, renames, moves, replaces,
 * shares, imports, records or signs in (agent-access Decision 10).
 */
export const AGENT_TOOLS: readonly AgentTool[] = [
  findItemsTool,
  getPlaybackTool,
];
