import {
  formatRecordingDuration,
  listCompositesForRecording,
  planRecordingStem,
  RECORDING_STEM_REFUSAL_COPY,
  type CompositeTrack,
  type RecordingStemSource,
} from '@org/audio-library-models';

/**
 * What the two `add a recording as a stem` sheets show
 * (composite-recording-stems design): from the Mix panel, the recordings of
 * the composite's tracks; from a recording's row, the composites that hold its
 * track. Pure; the sheet and the host sit around it.
 */

export const ADD_RECORDING_STEM_LABEL = 'Add recording as stem';
export const ADD_TO_COMPOSITE_LABEL = 'Add to composite';
export const RECORDING_PICKER_TITLE = 'Add a recording';
export const COMPOSITE_PICKER_TITLE = 'Add to which composite?';
export const NO_RECORDINGS_MESSAGE =
  'No recordings of these tracks on this device yet.';
export const NO_COMPOSITES_MESSAGE = 'No composite has this recording’s track.';
export const PICKER_CANCEL_LABEL = 'Cancel';
export const ADDED_NOTICE_TITLE = 'Added as a stem';

export type RecordingStemPickerRow = {
  id: string;
  label: string;
  meta?: string;
  /** Why the row cannot be chosen; absent when it can. */
  disabledReason?: string;
  accessibilityLabel: string;
};

type PickerRecording = RecordingStemSource;

const describeRecording = (recording: PickerRecording): string =>
  formatRecordingDuration(recording.durationMs);

/**
 * The recordings that could join this composite: those sung over one of its
 * tracks, newest first as given. One that cannot join (a different speed or
 * key, already a stem, not recorded along with the track) stays in the list,
 * greyed, with the reason.
 */
export const buildRecordingPickerRows = (
  composite: Pick<CompositeTrack, 'stems'>,
  recordings: readonly PickerRecording[],
): RecordingStemPickerRow[] =>
  recordings.flatMap((recording) => {
    const plan = planRecordingStem(composite, recording);

    if (!plan.fits && plan.reason === 'track-not-in-composite') {
      return [];
    }

    const duration = describeRecording(recording);

    return [
      {
        id: recording.id,
        label: recording.name,
        meta: plan.fits
          ? duration
          : `${duration} · ${RECORDING_STEM_REFUSAL_COPY[plan.reason]}`,
        ...(plan.fits
          ? {}
          : { disabledReason: RECORDING_STEM_REFUSAL_COPY[plan.reason] }),
        accessibilityLabel: `Add ${recording.name} as a stem`,
      },
    ];
  });

/** The composites holding the recording's track, greyed where it cannot join. */
export const buildCompositePickerRows = (
  composites: readonly Pick<CompositeTrack, 'id' | 'name' | 'stems'>[],
  recording: PickerRecording,
): RecordingStemPickerRow[] =>
  listCompositesForRecording(composites, recording).map((composite) => {
    const plan = planRecordingStem(composite, recording);
    const stemCount = `${composite.stems.length} stems`;

    return {
      id: composite.id,
      label: composite.name,
      meta: plan.fits
        ? stemCount
        : `${stemCount} · ${RECORDING_STEM_REFUSAL_COPY[plan.reason]}`,
      ...(plan.fits
        ? {}
        : { disabledReason: RECORDING_STEM_REFUSAL_COPY[plan.reason] }),
      accessibilityLabel: `Add to ${composite.name}`,
    };
  });

/**
 * Whether a recording's row offers `Add to composite`: only when some
 * composite holds the track it was sung over.
 */
export const canOfferAddToComposite = (
  composites: readonly Pick<CompositeTrack, 'stems'>[],
  recording: PickerRecording,
): boolean => listCompositesForRecording(composites, recording).length > 0;

/**
 * The confirmation: the stem's name and when it is heard. A composite builds
 * its mix when it starts, so a stem added while it plays waits for the next
 * start.
 */
export const describeAddedStem = (options: {
  stemName: string;
  compositeName: string;
  isPlaying: boolean;
}): string =>
  options.isPlaying
    ? `${options.stemName} is now in ${options.compositeName}. You’ll hear it the next time it starts.`
    : `${options.stemName} is now in ${options.compositeName}.`;
