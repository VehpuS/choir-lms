import {
  MAX_SHEET_MUSIC_SOURCES,
  sheetMusicLocationKey,
  type CompositeTrack,
  type DriveAudioSource,
  type SheetMusicSource,
} from '@org/audio-library-models';

import { hasReachedSheetMusicLimit } from '../manager/model';

/** A track or composite the file can be linked to, or why it can't. */
export type AttachTarget = {
  id: string;
  kind: 'composite' | 'track';
  name: string;
  /** Why it can't be chosen. */
  refusal?: { hasFile: boolean; reason: string };
};

type AttachRecord = {
  id: string;
  name: string;
  sheetMusic?: readonly SheetMusicSource[];
};

export const ALREADY_ATTACHED_REASON = 'Already has it';
export const ATTACH_LIMIT_REASON = `Full: it has ${MAX_SHEET_MUSIC_SOURCES} already`;
export const COMPOSITE_LABEL = 'Composite';

const normalize = (text: string) => text.trim().toLocaleLowerCase();

const toRefusal = (
  sheetMusic: readonly SheetMusicSource[],
  key: string,
): AttachTarget['refusal'] =>
  sheetMusic.some(({ location }) => sheetMusicLocationKey(location) === key)
    ? { hasFile: true, reason: ALREADY_ATTACHED_REASON }
    : hasReachedSheetMusicLimit(sheetMusic.length)
      ? { hasFile: false, reason: ATTACH_LIMIT_REASON }
      : undefined;

/** Everything in the library that can hold the file, by name. */
export const buildAttachTargets = (input: {
  composites: readonly Pick<CompositeTrack, 'id' | 'name' | 'sheetMusic'>[];
  source: SheetMusicSource;
  tracks: readonly Pick<
    DriveAudioSource,
    'adjustment' | 'id' | 'name' | 'sheetMusic'
  >[];
}): AttachTarget[] => {
  const key = sheetMusicLocationKey(input.source.location);
  const toTarget =
    (kind: AttachTarget['kind']) =>
    ({ id, name, sheetMusic = [] }: AttachRecord): AttachTarget => {
      const refusal = toRefusal(sheetMusic, key);

      return { id, kind, name, ...(refusal ? { refusal } : {}) };
    };

  return [
    // An adjusted track reads its original's list, so it holds none itself.
    ...input.tracks
      .filter(({ adjustment }) => adjustment === undefined)
      .map(toTarget('track')),
    ...input.composites.map(toTarget('composite')),
  ].sort((left, right) =>
    left.name.localeCompare(right.name, undefined, {
      numeric: true,
      sensitivity: 'base',
    }),
  );
};

export const filterAttachTargets = (
  targets: readonly AttachTarget[],
  query: string,
): AttachTarget[] =>
  targets.filter(({ name }) => normalize(name).includes(normalize(query)));

/** `2 tracks`, `1 composite`, or `2 tracks and 1 composite`. */
export const countAttachTargets = (
  targets: readonly Pick<AttachTarget, 'kind'>[],
): string => {
  const tracks = targets.filter(({ kind }) => kind === 'track').length;
  const count = (amount: number, noun: string) =>
    amount > 0 ? [`${amount} ${noun}${amount === 1 ? '' : 's'}`] : [];

  return [
    ...count(tracks, 'track'),
    ...count(targets.length - tracks, 'composite'),
  ].join(' and ');
};

/** What the library says once the links were made. */
export const describeAttachResult = (
  label: string,
  result: { added: readonly AttachTarget[]; failed: readonly AttachTarget[] },
): { message: string; title: string } => {
  if (result.added.length === 0) {
    return {
      message: `${label} could not be added. Try again.`,
      title: 'Nothing added',
    };
  }

  const added = `${label} was added to ${countAttachTargets(result.added)}.`;

  return {
    message:
      result.failed.length > 0
        ? `${added} ${result.failed.map(({ name }) => name).join(', ')} could not be changed.`
        : added,
    title: 'Sheet music added',
  };
};
