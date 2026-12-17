import {
  MAX_ORIGINAL_RECORDING_LINKS,
  STREAMING_SERVICE_LABELS,
  getDefaultOriginalRecordingLabel,
  type OriginalRecordingLink,
} from '@org/audio-library-models';

import type { OriginalLinkAddStatus } from './hooks/use-source-original-links';

export const ORIGINAL_RECORDING_EMPTY_MESSAGE =
  'No links yet. Add the song’s recording on YouTube, YouTube Music, Spotify, or any web page, to listen to it next to your practice track.';
export const ORIGINAL_RECORDING_LIMIT_MESSAGE = `A track can have up to ${MAX_ORIGINAL_RECORDING_LINKS} links. Remove one to add another.`;
export const ORIGINAL_RECORDING_HELP =
  'Paste a link to a YouTube video, a YouTube Music song, a Spotify track or album, or any web page.';

const ADD_MESSAGES: Record<Exclude<OriginalLinkAddStatus, 'added'>, string> = {
  duplicate: 'This track already has that link.',
  failed: 'The link could not be added. Try again.',
  full: ORIGINAL_RECORDING_LIMIT_MESSAGE,
  refused: 'Enter a web link that starts with http:// or https://.',
};

/** What the add form says when a link was not added; null once it was. */
export const describeOriginalLinkAddStatus = (
  status: OriginalLinkAddStatus,
): string | null => {
  return status === 'added' ? null : ADD_MESSAGES[status];
};

export type OriginalRecordingRowPresentation = {
  /** Where the link opens outside the app: `Open in YouTube`, `Open link`. */
  openLabel: string;
  /** The service or site, and whether it plays here. */
  detail: string;
  /** Whether the app can play it in an official embed. */
  canListenHere: boolean;
};

export const describeOriginalRecordingRow = (
  link: OriginalRecordingLink,
): OriginalRecordingRowPresentation => {
  const canListenHere = link.embed !== undefined;

  if (link.service === 'web') {
    return {
      canListenHere,
      detail: getDefaultOriginalRecordingLabel('web', link.url),
      openLabel: 'Open link',
    };
  }

  const serviceLabel = STREAMING_SERVICE_LABELS[link.service];

  return {
    canListenHere,
    detail: canListenHere
      ? `${serviceLabel} · Plays here`
      : `${serviceLabel} · Opens in ${serviceLabel}`,
    openLabel: `Open in ${serviceLabel}`,
  };
};
