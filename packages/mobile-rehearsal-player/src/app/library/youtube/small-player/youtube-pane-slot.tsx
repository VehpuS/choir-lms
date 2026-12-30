import type { PlayableItem } from '@org/audio-library-models';

/** Whether the side pane shows a video: never on native, for now. */
export const useIsVideoInPane: (item: PlayableItem | null) => boolean = () =>
  false;

export const YouTubePaneSlot = () => null;
