import {
  DEFAULT_BEATS_PER_BAR,
  DEFAULT_TONE_LEVEL_DB,
  MAX_COUNT_BARS,
  MAX_COUNT_BEATS,
  MAX_SILENT_LEAD_IN_SECONDS,
  MAX_TONE_INTO_MUSIC_BEATS,
  MAX_TONE_LEVEL_DB,
  MIN_COUNT_BARS,
  MIN_COUNT_BEATS,
  MIN_SILENT_LEAD_IN_SECONDS,
  MIN_TONE_INTO_MUSIC_BEATS,
  MIN_TONE_LEVEL_DB,
  type IntroTempo,
  type IntroTempoCandidate,
  type IntroTone,
  type IntroToneSource,
  type IntroToneVoice,
  type ItemIntro,
} from '@org/audio-library-models';
import { clamp, isEqual } from 'es-toolkit';

import { reduceIntroTempo, type IntroTempoAction } from './tempo-draft';

/**
 * The `Intro` sheet's draft (track-lead-in task 4.1, design §10): the lead-in
 * and starting-note choices being edited. Tempo and trim are carried through
 * unchanged here; their sections (tasks 4.2, 4.3) edit them.
 */

export type IntroLeadInMode = 'off' | 'silent' | 'count';
export type IntroCountUnit = 'bars' | 'beats';
export type IntroSustainKind = IntroTone['sustain']['kind'];

export type IntroDraft = {
  mode: IntroLeadInMode;
  silentSeconds: number;
  countUnit: IntroCountUnit;
  countLength: number;
  accentDownbeat: boolean;
  showVisualCount: boolean;
  /** Whether the starting note section is on; `tone` keeps its values. */
  toneOn: boolean;
  tone: IntroTone;
  /** The beats an `Into it` tone carries on for. */
  toneIntoBeats: number;
  /**
   * True until the starting note is edited, for an item with no saved note,
   * so a score suggestion that arrives after the sheet opens can still fill it.
   */
  takesSuggestedTone: boolean;
  /** The same for a tempo read from the score, until the tempo is edited. */
  takesSuggestedTempo: boolean;
  /** Whether the user has changed anything; suggestions alone are not edits. */
  isEdited: boolean;
  tempo?: IntroTempo;
  trimStartMs?: number;
};

/** A starting note the sheet can offer, such as the score's first note. */
export type IntroToneSuggestion = { midi: number; source: IntroToneSource };

export const DEFAULT_SILENT_SECONDS = 2;
export const SILENT_SECONDS_STEP = 0.5;
export const DEFAULT_COUNT_BARS = 2;
export const DEFAULT_TONE_INTO_BEATS = 2;
/** Middle C, when nothing better is known. */
export const DEFAULT_TONE_MIDI = 60;

export type IntroDraftAction =
  | { type: 'mode-changed'; mode: IntroLeadInMode }
  | { type: 'silent-seconds-stepped'; direction: 1 | -1 }
  | { type: 'silent-seconds-typed'; seconds: number }
  | { type: 'count-length-stepped'; direction: 1 | -1 }
  | { type: 'count-unit-changed'; unit: IntroCountUnit }
  | { type: 'accent-changed'; value: boolean }
  | { type: 'show-count-changed'; value: boolean }
  | { type: 'tone-changed'; value: boolean }
  | { type: 'tone-note-changed'; midi: number; source: IntroToneSource }
  | { type: 'tone-voice-changed'; voice: IntroToneVoice }
  | { type: 'tone-sustain-changed'; kind: IntroSustainKind }
  | { type: 'tone-into-beats-stepped'; direction: 1 | -1 }
  | { type: 'tone-level-changed'; levelDb: number }
  | { type: 'trim-set'; ms: number }
  | IntroTempoAction;

/** Values the sheet fills in for the user; they do not count as edits. */
export type IntroSuggestionAction =
  | { type: 'tone-suggested'; suggestion: IntroToneSuggestion }
  | { type: 'tempo-suggested'; candidate: IntroTempoCandidate };

const beatsPerBarOf = (draft: Pick<IntroDraft, 'tempo'>) => {
  return draft.tempo?.beatsPerBar ?? DEFAULT_BEATS_PER_BAR;
};

export const countLimits = (unit: IntroCountUnit) => {
  return unit === 'bars'
    ? { max: MAX_COUNT_BARS, min: MIN_COUNT_BARS }
    : { max: MAX_COUNT_BEATS, min: MIN_COUNT_BEATS };
};

export const createIntroDraft = (options: {
  intro: ItemIntro | undefined;
  suggestedTone?: IntroToneSuggestion | null;
}): IntroDraft => {
  const { intro, suggestedTone } = options;
  const leadIn = intro?.leadIn;
  const tone: IntroTone = intro?.tone ?? {
    levelDb: DEFAULT_TONE_LEVEL_DB,
    midi: suggestedTone?.midi ?? DEFAULT_TONE_MIDI,
    source: suggestedTone?.source ?? 'piano',
    sustain: { kind: 'until-music' },
    voice: 'organ',
  };

  return {
    accentDownbeat: leadIn?.kind === 'count' ? leadIn.accentDownbeat : true,
    countLength: leadIn?.kind === 'count' ? leadIn.length : DEFAULT_COUNT_BARS,
    countUnit: leadIn?.kind === 'count' ? leadIn.unit : 'bars',
    mode: leadIn?.kind ?? 'off',
    showVisualCount: leadIn?.kind === 'count' ? leadIn.showVisualCount : true,
    silentSeconds:
      leadIn?.kind === 'silent' ? leadIn.seconds : DEFAULT_SILENT_SECONDS,
    isEdited: false,
    takesSuggestedTempo: intro?.tempo === undefined,
    takesSuggestedTone: intro?.tone === undefined,
    tone,
    toneIntoBeats:
      tone.sustain.kind === 'into-music'
        ? tone.sustain.beats
        : DEFAULT_TONE_INTO_BEATS,
    toneOn: intro?.tone !== undefined,
    ...(intro?.tempo ? { tempo: intro.tempo } : {}),
    ...(intro?.trimStartMs !== undefined
      ? { trimStartMs: intro.trimStartMs }
      : {}),
  };
};

const convertCountLength = (draft: IntroDraft, unit: IntroCountUnit) => {
  const beatsPerBar = beatsPerBarOf(draft);
  const length =
    unit === 'beats'
      ? draft.countLength * beatsPerBar
      : Math.ceil(draft.countLength / beatsPerBar);
  const { max, min } = countLimits(unit);

  return clamp(length, min, max);
};

const sustainFor = (
  kind: IntroSustainKind,
  beats: number,
): IntroTone['sustain'] => {
  return kind === 'into-music' ? { beats, kind } : { kind };
};

const reduceTone = (draft: IntroDraft, action: IntroDraftAction) => {
  switch (action.type) {
    case 'tone-note-changed':
      return { ...draft.tone, midi: action.midi, source: action.source };
    case 'tone-voice-changed':
      return { ...draft.tone, voice: action.voice };
    case 'tone-sustain-changed':
      return {
        ...draft.tone,
        sustain: sustainFor(action.kind, draft.toneIntoBeats),
      };
    case 'tone-level-changed':
      return {
        ...draft.tone,
        levelDb: clamp(
          Math.round(action.levelDb),
          MIN_TONE_LEVEL_DB,
          MAX_TONE_LEVEL_DB,
        ),
      };
    default:
      return draft.tone;
  }
};

/** A silence's length: 0.5 to 30 s, to a tenth of a second (track-lead-in 7.6). */
export const clampSilentSeconds = (seconds: number) => {
  return (
    Math.round(
      clamp(seconds, MIN_SILENT_LEAD_IN_SECONDS, MAX_SILENT_LEAD_IN_SECONDS) *
        10,
    ) / 10
  );
};

/** A typed silence length in seconds, or null when it is not a number. */
export const parseTypedSeconds = (text: string): number | null => {
  const value = Number(text.trim().replace(',', '.').replace(/\s*s$/i, ''));

  return text.trim() === '' || !Number.isFinite(value) ? null : value;
};

/**
 * Whether the tempo matters to this intro (track-lead-in 7.5): a count, or a
 * starting note that lasts a number of beats. The `Tempo` section shows only
 * then; a saved tempo is kept either way.
 */
export const introUsesTempo = (draft: IntroDraft): boolean => {
  return (
    draft.mode === 'count' ||
    (draft.toneOn && draft.tone.sustain.kind !== 'until-music')
  );
};

const reduceDraft = (
  draft: IntroDraft,
  action: Exclude<IntroDraftAction, IntroTempoAction>,
): IntroDraft => {
  switch (action.type) {
    case 'mode-changed':
      return { ...draft, mode: action.mode };
    case 'silent-seconds-stepped':
      return {
        ...draft,
        silentSeconds: clampSilentSeconds(
          draft.silentSeconds + action.direction * SILENT_SECONDS_STEP,
        ),
      };
    case 'silent-seconds-typed':
      return {
        ...draft,
        silentSeconds: clampSilentSeconds(action.seconds),
      };
    case 'count-length-stepped': {
      const { max, min } = countLimits(draft.countUnit);

      return {
        ...draft,
        countLength: clamp(draft.countLength + action.direction, min, max),
      };
    }
    case 'count-unit-changed':
      return action.unit === draft.countUnit
        ? draft
        : {
            ...draft,
            countLength: convertCountLength(draft, action.unit),
            countUnit: action.unit,
          };
    case 'accent-changed':
      return { ...draft, accentDownbeat: action.value };
    case 'show-count-changed':
      return { ...draft, showVisualCount: action.value };
    case 'tone-changed':
      return { ...draft, toneOn: action.value };
    case 'trim-set':
      return { ...draft, trimStartMs: action.ms > 0 ? action.ms : undefined };
    case 'tone-into-beats-stepped': {
      const toneIntoBeats = clamp(
        draft.toneIntoBeats + action.direction,
        MIN_TONE_INTO_MUSIC_BEATS,
        MAX_TONE_INTO_MUSIC_BEATS,
      );

      return {
        ...draft,
        tone: {
          ...draft.tone,
          sustain: { beats: toneIntoBeats, kind: 'into-music' },
        },
        takesSuggestedTone: false,
        toneIntoBeats,
      };
    }
    default:
      return {
        ...draft,
        takesSuggestedTone: false,
        tone: reduceTone(draft, action),
      };
  }
};

const isTempoAction = (action: IntroDraftAction): action is IntroTempoAction =>
  action.type.startsWith('tempo-');

const applySuggestion = (
  draft: IntroDraft,
  action: IntroSuggestionAction,
): IntroDraft => {
  if (action.type === 'tempo-suggested') {
    return draft.takesSuggestedTempo
      ? {
          ...draft,
          tempo: reduceIntroTempo(undefined, {
            candidate: action.candidate,
            type: 'tempo-candidate-used',
          }),
        }
      : draft;
  }

  const { midi, source } = action.suggestion;

  return draft.takesSuggestedTone
    ? { ...draft, tone: { ...draft.tone, midi, source } }
    : draft;
};

export const introDraftReducer = (
  draft: IntroDraft,
  action: IntroDraftAction | IntroSuggestionAction,
): IntroDraft => {
  if (action.type === 'tone-suggested' || action.type === 'tempo-suggested') {
    return applySuggestion(draft, action);
  }

  const edited = isTempoAction(action)
    ? {
        ...draft,
        takesSuggestedTempo: false,
        tempo: reduceIntroTempo(draft.tempo, action),
      }
    : reduceDraft(draft, action);

  return { ...edited, isEdited: true };
};

/** The intro to save, or `undefined` when nothing is left to store. */
export const introFromDraft = (draft: IntroDraft): ItemIntro | undefined => {
  const leadIn: ItemIntro['leadIn'] =
    draft.mode === 'silent'
      ? { kind: 'silent', seconds: draft.silentSeconds }
      : draft.mode === 'count'
        ? {
            accentDownbeat: draft.accentDownbeat,
            kind: 'count',
            length: draft.countLength,
            showVisualCount: draft.showVisualCount,
            unit: draft.countUnit,
          }
        : undefined;
  const intro: ItemIntro = {
    ...(leadIn ? { leadIn } : {}),
    ...(draft.tempo ? { tempo: draft.tempo } : {}),
    ...(draft.toneOn ? { tone: draft.tone } : {}),
    ...(draft.trimStartMs !== undefined
      ? { trimStartMs: draft.trimStartMs }
      : {}),
  };

  return Object.keys(intro).length > 0 ? intro : undefined;
};

export const hasUnsavedIntroEdits = (
  draft: IntroDraft,
  saved: ItemIntro | undefined,
) => {
  return (
    draft.isEdited && !isEqual(introFromDraft(draft) ?? null, saved ?? null)
  );
};
