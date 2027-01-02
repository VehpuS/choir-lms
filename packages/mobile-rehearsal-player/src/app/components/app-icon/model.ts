// App-wide icon vocabulary. The names are the semantic keys the app already
// used with MaterialCommunityIcons, so call sites and icon-name unions keep
// working while every glyph now renders from Phosphor (Nocturne's icon set).
// The glyph map stays free of React Native imports so the icon-semantics
// distinctness rules can be asserted in plain node tests.

export type PhosphorGlyph =
  | 'ArrowCircleDown'
  | 'ArrowClockwise'
  | 'ArrowCounterClockwise'
  | 'ArrowLineDown'
  | 'ArrowLineUp'
  | 'ArrowSquareOut'
  | 'ArrowsClockwise'
  | 'ArrowsIn'
  | 'ArrowsLeftRight'
  | 'ArrowsOut'
  | 'ArrowsVertical'
  | 'CaretDown'
  | 'CaretLeft'
  | 'CaretRight'
  | 'CaretUp'
  | 'Check'
  | 'CheckCircle'
  | 'Circle'
  | 'CloudSlash'
  | 'ClockCountdown'
  | 'ClockCounterClockwise'
  | 'BookOpen'
  | 'Columns'
  | 'Copy'
  | 'DotsSixVertical'
  | 'DotsThreeVertical'
  | 'File'
  | 'Flag'
  | 'FloppyDisk'
  | 'Folder'
  | 'FolderPlus'
  | 'Info'
  | 'ListChecks'
  | 'ListDashes'
  | 'ListNumbers'
  | 'ListPlus'
  | 'MagnifyingGlass'
  | 'MagnifyingGlassPlus'
  | 'Microphone'
  | 'Minus'
  | 'MonitorPlay'
  | 'MinusCircle'
  | 'MusicNote'
  | 'MusicNotes'
  | 'MusicNotesPlus'
  | 'MusicNotesSimple'
  | 'Pause'
  | 'PencilSimple'
  | 'PianoKeys'
  | 'Play'
  | 'PlayCircle'
  | 'Playlist'
  | 'Plus'
  | 'Queue'
  | 'Record'
  | 'Repeat'
  | 'RepeatOnce'
  | 'Rows'
  | 'Shapes'
  | 'Shuffle'
  | 'SkipBack'
  | 'SkipForward'
  | 'SlidersHorizontal'
  | 'SortAscending'
  | 'SortDescending'
  | 'SpeakerHigh'
  | 'SpeakerLow'
  | 'SpeakerX'
  | 'Stop'
  | 'Tag'
  | 'TextAlignLeft'
  | 'Toolbox'
  | 'Trash'
  | 'UserCircle'
  | 'Warning'
  | 'Waveform'
  | 'X'
  | 'XCircle'
  | 'ArrowUUpLeft'
  | 'ArrowUUpRight'
  | 'ChatCircleText'
  | 'Cursor'
  | 'Eraser'
  | 'EyeSlash'
  | 'Eye'
  | 'Highlighter'
  | 'PencilLine'
  | 'TextT';

export type AppIconWeight = 'fill' | 'regular';

export type AppIconGlyph = {
  glyph: PhosphorGlyph;
  // Rehearsal skip controls carry their jump length as a numeral inside the
  // arrow, mirroring the platform "go back / forward 15" symbols.
  skipSeconds?: number;
  weight: AppIconWeight;
};

const REHEARSAL_SKIP_SECONDS = 15;

const regular = (glyph: PhosphorGlyph): AppIconGlyph => ({
  glyph,
  weight: 'regular',
});

const filled = (glyph: PhosphorGlyph): AppIconGlyph => ({
  glyph,
  weight: 'fill',
});

export const APP_ICON_GLYPHS = {
  // Transport: filled weight per design Decision 3.
  pause: filled('Pause'),
  play: filled('Play'),
  // The same glyph at regular weight, for a play action that is not the
  // current primary (playlist detail's neutral `Ordered`).
  'play-outline': regular('Play'),
  'play-circle-outline': regular('PlayCircle'),
  'skip-previous': filled('SkipBack'),
  'skip-next': filled('SkipForward'),
  'rewind-15': {
    glyph: 'ArrowCounterClockwise',
    skipSeconds: REHEARSAL_SKIP_SECONDS,
    weight: 'regular',
  },
  'fast-forward-15': {
    glyph: 'ArrowClockwise',
    skipSeconds: REHEARSAL_SKIP_SECONDS,
    weight: 'regular',
  },
  replay: regular('ArrowCounterClockwise'),

  // Session modes: repeat states share the repeat family; shuffle alone uses
  // the crossing-arrows glyph.
  repeat: regular('Repeat'),
  'repeat-once': regular('RepeatOnce'),
  shuffle: regular('Shuffle'),
  // Queue order, the unshuffled counterpart of `shuffle` (Up next's mode chips).
  'list-numbers': regular('ListNumbers'),

  // Row management.
  'dots-vertical': regular('DotsThreeVertical'),
  'drag-vertical': regular('DotsSixVertical'),
  'chevron-up': regular('CaretUp'),
  'chevron-down': regular('CaretDown'),
  'chevron-left': regular('CaretLeft'),
  'chevron-right': regular('CaretRight'),
  plus: regular('Plus'),
  minus: regular('Minus'),

  // Entities and navigation.
  'file-outline': regular('File'),
  // The PDF layouts: a column of pages, one page, pages side by side, two pages open.
  'pdf-layout-scroll': regular('Rows'),
  'pdf-layout-pages': regular('File'),
  'pdf-layout-strip': regular('Columns'),
  'pdf-layout-spread': regular('BookOpen'),
  'folder-outline': regular('Folder'),
  'folder-plus': filled('FolderPlus'),
  'folder-plus-outline': regular('FolderPlus'),
  history: regular('ClockCounterClockwise'),
  'history-filled': filled('ClockCounterClockwise'),
  'music-note': filled('MusicNote'),
  'music-note-outline': regular('MusicNote'),
  // A YouTube video in the library: a screen with play, not YouTube's logo,
  // whose use YouTube's brand rules restrict (youtube-track-type design 1).
  'video-outline': regular('MonitorPlay'),
  'music-note-multiple': filled('MusicNotes'),
  'music-note-multiple-outline': regular('MusicNotes'),
  'playlist-music-outline': regular('Playlist'),
  'sheet-music-outline': regular('MusicNotesSimple'),
  // Track markers: a flag, the same figure drawn on the waveform.
  'flag-outline': regular('Flag'),
  'tag-outline': regular('Tag'),
  'text-align-left': regular('TextAlignLeft'),
  'view-list': regular('Queue'),
  waveform: regular('Waveform'),

  // Menu actions: one glyph per action, shared by every menu that offers it.
  'content-copy': regular('Copy'),
  'swap-horizontal': regular('ArrowsLeftRight'),
  'fit-height': regular('ArrowsVertical'),
  'pencil-outline': regular('PencilSimple'),
  'trash-can-outline': regular('Trash'),
  'open-in-new': regular('ArrowSquareOut'),
  'format-list-bulleted': regular('ListDashes'),
  'playlist-plus': regular('ListPlus'),
  'content-save-outline': regular('FloppyDisk'),
  'skip-next-outline': regular('SkipForward'),
  'arrow-collapse-up': regular('ArrowLineUp'),
  'arrow-collapse-down': regular('ArrowLineDown'),

  // Drive access: the session is disconnected, or a file needs attention.
  'cloud-slash': regular('CloudSlash'),
  'alert-outline': regular('Warning'),

  // Notes and statements (the session-scope line on the shaping sheet).
  'information-outline': regular('Info'),

  // The piano overlay's open/close control: a row of piano keys, not a
  // computer keyboard.
  'piano-keyboard': regular('PianoKeys'),
  // The same glyph filled, for the tab bar's piano item while the piano is open.
  'piano-keyboard-filled': filled('PianoKeys'),

  // Practice tools: the one control (and menu) that holds the piano and pitch
  // detection, and the pitch detection row's microphone.
  'practice-tools': regular('Toolbox'),
  'practice-tools-filled': filled('Toolbox'),
  'microphone-outline': regular('Microphone'),
  // The viewer-only `Show other-octave matches` setting: more notes marked.
  'music-notes-plus': regular('MusicNotesPlus'),
  // The Recording tool's row, and the strip's stop control: a record dot and a
  // stop square, kept apart from the pitch detection microphone.
  record: regular('Record'),
  stop: filled('Stop'),
  // Opens the full Pitch view from the monitor strip.
  'arrow-expand': regular('ArrowsOut'),
  // Leaves a full-screen surface (the piano's full screen), the pair of arrow-expand.
  'arrow-collapse': regular('ArrowsIn'),

  // Marks on sheet music: the annotating mode, its tools, undo and redo, and
  // whether the marks show while reading.
  'pencil-line': regular('PencilLine'),
  cursor: regular('Cursor'),
  highlighter: regular('Highlighter'),
  shapes: regular('Shapes'),
  'text-tool': regular('TextT'),
  'comment-text': regular('ChatCircleText'),
  eraser: regular('Eraser'),
  undo: regular('ArrowUUpLeft'),
  redo: regular('ArrowUUpRight'),
  eye: regular('Eye'),
  'eye-slash': regular('EyeSlash'),

  // Account.
  'account-circle-outline': regular('UserCircle'),

  // A file kept offline (a circled down arrow: the copy is on this device).
  'offline-kept': filled('ArrowCircleDown'),

  // Selection.
  check: regular('Check'),
  'check-circle': filled('CheckCircle'),
  'circle-outline': regular('Circle'),
  // A folder with some, not all, of its contents selected.
  'minus-circle': filled('MinusCircle'),
  // Enters multiple selection (the Add and Library `Select` control).
  'select-multiple': regular('ListChecks'),

  // Search, filter, sort, refresh.
  close: regular('X'),
  'close-circle-outline': regular('XCircle'),
  magnify: regular('MagnifyingGlass'),
  'zoom-in': regular('MagnifyingGlassPlus'),
  'tune-variant': regular('SlidersHorizontal'),
  'sort-ascending': regular('SortAscending'),
  'sort-descending': regular('SortDescending'),
  refresh: regular('ArrowsClockwise'),
  'progress-clock': regular('ClockCountdown'),

  // Volume.
  'volume-high': regular('SpeakerHigh'),
  'volume-low': regular('SpeakerLow'),
  'volume-off': regular('SpeakerX'),
} satisfies Record<string, AppIconGlyph>;

export type AppIconName = keyof typeof APP_ICON_GLYPHS;

export const resolveAppIconGlyph = (name: AppIconName): AppIconGlyph => {
  return APP_ICON_GLYPHS[name];
};

// Numeral inside a skip glyph, sized so it fits within the arrow's circle.
const SKIP_SECONDS_LABEL_SCALE = 0.34;

export const resolveSkipSecondsLabelSize = (iconSize: number) => {
  return Math.round(iconSize * SKIP_SECONDS_LABEL_SCALE);
};
