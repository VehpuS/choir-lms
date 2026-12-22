/** What the Debug log says (in-app-debug-log). */
export const DEBUG_LOG_COPY = {
  settingsTitle: 'Debug log',
  settingsSummary: 'Record what the app does, for bug reports',
  intro:
    'Record what the app does, such as audio changes, the microphone and the page going to the background, to find a problem that only shows on a phone. It is off until you turn it on.',
  recordSwitch: 'Record a debug log',
  download: 'Download log',
  share: 'Share log',
  copy: 'Copy log',
  clear: 'Clear log',
  copied: 'Log copied',
  copyFailed: 'Copying did not work. Select the text below and copy it.',
  downloaded: 'Log saved to your downloads',
  downloadFailed: 'The log could not be saved. Try “Copy log” instead.',
  shared: 'Log shared',
  shareFailed: 'The log could not be shared. Try “Copy log” instead.',
  privacy:
    'The log holds no audio and no track, file or folder names, and nothing you typed. It does hold the names of your audio devices, such as earbuds. It stays on this device until you download, share or copy it.',
  markThin: 'Sound is thin',
  markClear: 'Sound is clear',
  markOther: 'Mark',
  markBarLabel: 'Debug log marks',
} as const;

export const MARK_LABELS = {
  thin: 'Sound is thin',
  clear: 'Sound is clear',
  other: 'Mark',
} as const;

/** `3 events held`, with how many older ones the buffer let go. */
export const describeLogCount = (count: number, dropped: number): string => {
  const held = `${count} ${count === 1 ? 'event' : 'events'} held`;

  return dropped > 0 ? `${held}, ${dropped} older dropped` : held;
};

/** Said after a share or copy that had to leave the oldest events out to fit. */
export const describeTrimmed = (status: string, trimmed: number): string =>
  trimmed > 0
    ? `${status}, without the oldest ${trimmed} ${trimmed === 1 ? 'event' : 'events'} so it fits`
    : status;
