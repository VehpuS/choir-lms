import { addMarkersTool } from './add-markers';
import { addToPlaylistTool } from './add-to-playlist';
import type { AgentTool } from './agent-tool';
import { controlPlaybackTool } from './control-playback';
import { createLoopTool } from './create-loop';
import { createPlaylistTool } from './create-playlist';
import { findItemsTool } from './find-items';
import { getPlaybackTool } from './get-playback';
import { playItemsTool } from './play-items';

/** What the page offers; a spec holds the names to `AGENT_TOOL_NAMES`. */
export const AGENT_TOOLS: readonly AgentTool[] = [
  findItemsTool,
  getPlaybackTool,
  playItemsTool,
  controlPlaybackTool,
  createLoopTool,
  addMarkersTool,
  createPlaylistTool,
  addToPlaylistTool,
];
