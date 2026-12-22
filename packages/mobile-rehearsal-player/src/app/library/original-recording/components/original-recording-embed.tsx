import type { OriginalRecordingEmbedFrame } from '../original-recording-model';

/**
 * Native builds have no web view, so links open in the service's own app
 * instead; only the web build plays an official embed.
 */
export const CAN_EMBED_ORIGINAL_RECORDING = false;

export const OriginalRecordingEmbed: (props: {
  frame: OriginalRecordingEmbedFrame;
}) => null = () => null;
