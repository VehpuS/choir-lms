import { type ItemIntro, resolveTrackIntro } from './item-intro.ts';
import type {
  DriveAudioSource,
  NamedLoop,
  PlayableItem,
} from './rehearsal-domain.ts';

// When an item's intro plays (track-lead-in Decision 2): only when the item
// starts from its beginning, never when playback continues inside it.

/** How playback came to start or move within an item. */
export const ITEM_START_KINDS = [
  /** Play on a stopped item, or the user chose another item. */
  'start',
  /** Play from the start, or Previous back to the item's start. */
  'restart',
  /** The queue or a playlist moved on into the item, by itself or by Next. */
  'queue-advance',
  /** Previous moved back to the item before. */
  'queue-previous',
  /** Play after a pause. */
  'resume',
  /** A seek or skip by seconds. */
  'seek',
  /** Dragging the playhead. */
  'scrub',
  /** A jump to a marker, in this item or another. */
  'marker-jump',
  /** A loop going round again. */
  'loop-repeat',
  /** The same item reloaded because its audio changed. */
  'audio-reload',
] as const;
export type ItemStartKind = (typeof ITEM_START_KINDS)[number];

const STARTS_FROM_BEGINNING: ReadonlySet<ItemStartKind> = new Set([
  'start',
  'restart',
  'queue-advance',
  'queue-previous',
]);

export type IntroLookup = {
  /** A saved track by id, for an adjusted track's parent. */
  readonly track: (id: string) => Pick<DriveAudioSource, 'intro'> | undefined;
  readonly loop: (id: string) => Pick<NamedLoop, 'intro'> | undefined;
};

/**
 * The intro an item plays: a loop's own, or a track's own or, for an adjusted
 * track without one, its parent's. Composites and recordings played over
 * their track have none.
 */
export const resolvePlayableItemIntro = (
  item: Pick<PlayableItem, 'kind' | 'loopId' | 'recordingId' | 'source'>,
  lookup: IntroLookup,
): ItemIntro | undefined => {
  if (item.recordingId !== undefined) {
    return undefined;
  }

  if (item.kind === 'loop') {
    return item.loopId === undefined
      ? undefined
      : lookup.loop(item.loopId)?.intro;
  }

  if (item.kind !== 'track') {
    return undefined;
  }

  const parentId = item.source.adjustment?.sourceRef;

  return resolveTrackIntro(
    item.source,
    parentId === undefined ? undefined : lookup.track(parentId),
  );
};

export type IntroTriggerInput = {
  readonly kind: ItemStartKind;
  readonly intro: ItemIntro | undefined;
  /** The `Play intros` setting. */
  readonly playIntros: boolean;
  /** The loop editor's preview, which plays the range being edited as is. */
  readonly isLoopPreview?: boolean;
};

/** Whether this start plays the item's intro before the item. */
export const shouldPlayIntro = ({
  kind,
  intro,
  playIntros,
  isLoopPreview = false,
}: IntroTriggerInput): boolean =>
  playIntros &&
  !isLoopPreview &&
  intro !== undefined &&
  STARTS_FROM_BEGINNING.has(kind);
