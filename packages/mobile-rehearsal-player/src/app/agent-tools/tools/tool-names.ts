/**
 * Every tool the page offers, and no other (agent-access Decision 10): none
 * deletes, renames, moves, replaces, shares, imports, records or signs in.
 */
export const AGENT_TOOL_NAMES = [
  'find_items',
  'get_playback',
  'play_items',
  'control_playback',
  'create_loop',
  'add_markers',
  'create_playlist',
  'add_to_playlist',
] as const;

export type AgentToolName = (typeof AGENT_TOOL_NAMES)[number];
