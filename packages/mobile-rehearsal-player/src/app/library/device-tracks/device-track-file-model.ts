import {
  DEFAULT_SUPPORTED_AUDIO_EXTENSIONS,
  DEFAULT_SUPPORTED_AUDIO_MIME_TYPES,
} from '../../../config/defaults';

/**
 * Audio files over this size are refused before anything is read: the
 * resumable upload could take more, but a rehearsal track this large is
 * almost always a video or a whole album.
 */
export const DEVICE_TRACK_MAX_BYTES = 200 * 1024 * 1024;

/** A file the user picked on this device; its bytes are read a window at a time. */
export type DeviceTrackFile = {
  mimeType: string;
  name: string;
  /** Bytes in `[start, end)`, so a long file never sits in memory whole. */
  readRange: (start: number, end: number) => Promise<Uint8Array>;
  size: number;
};

export type DeviceTrackChoice =
  | { file: DeviceTrackFile; status: 'chosen' }
  | { status: 'cancelled' }
  /** This platform has no file chooser yet (native: follow-up F.1). */
  | { status: 'unsupported' };

export type DeviceTrackRefusal = 'empty' | 'too-large' | 'unsupported-type';

export type DeviceTrackCheck =
  | {
      file: DeviceTrackFile;
      /** The type to upload with: the file's own, or one from its extension. */
      mimeType: string;
      status: 'accepted';
    }
  | { reason: DeviceTrackRefusal; status: 'refused' };

type SupportedAudio = {
  extensions: readonly string[];
  mimeTypes: readonly string[];
};

const DEFAULT_SUPPORTED_AUDIO: SupportedAudio = {
  extensions: DEFAULT_SUPPORTED_AUDIO_EXTENSIONS,
  mimeTypes: DEFAULT_SUPPORTED_AUDIO_MIME_TYPES,
};

// Browsers often report no type for `.flac` or `.m4a`; Drive then needs one.
const EXTENSION_MIME_TYPES: Record<string, string> = {
  aac: 'audio/aac',
  flac: 'audio/flac',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
};

const MEGABYTE = 1024 * 1024;

export const getFileExtension = (name: string): string | undefined => {
  const dot = name.lastIndexOf('.');

  return dot > 0 && dot < name.length - 1
    ? name.slice(dot + 1).toLowerCase()
    : undefined;
};

/** What the browser's chooser offers: the extensions the player plays. */
export const buildDeviceTrackAccept = (
  extensions: readonly string[] = DEFAULT_SUPPORTED_AUDIO.extensions,
): string => extensions.map((extension) => `.${extension}`).join(',');

const describeExtensions = (extensions: readonly string[]): string => {
  const names = extensions.map((extension) => extension.toUpperCase());

  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`
    : (names[0] ?? '');
};

export const describeDeviceTrackRefusal = (
  reason: DeviceTrackRefusal,
  supported: SupportedAudio = DEFAULT_SUPPORTED_AUDIO,
  maxBytes: number = DEVICE_TRACK_MAX_BYTES,
): string => {
  switch (reason) {
    case 'empty':
      return 'That file is empty. Choose another.';
    case 'too-large':
      return `Files over ${Math.round(maxBytes / MEGABYTE)} MB cannot be added here.`;
    case 'unsupported-type':
      return `Choose an audio file: ${describeExtensions(supported.extensions)}.`;
  }
};

export const describeDeviceTrackHelp = (
  supported: SupportedAudio = DEFAULT_SUPPORTED_AUDIO,
  maxBytes: number = DEVICE_TRACK_MAX_BYTES,
): string =>
  `${describeExtensions(supported.extensions)}, up to ${Math.round(maxBytes / MEGABYTE)} MB. ` +
  'It is saved to your Google Drive, then added to the library.';

/**
 * Checks a chosen audio file before anything is read or uploaded: a type the
 * player plays (by its extension, or its type when it has no extension), and
 * a size within the limit.
 */
export const checkDeviceTrackFile = (
  file: DeviceTrackFile,
  supported: SupportedAudio = DEFAULT_SUPPORTED_AUDIO,
  maxBytes: number = DEVICE_TRACK_MAX_BYTES,
): DeviceTrackCheck => {
  const extension = getFileExtension(file.name);
  const mimeType = file.mimeType.toLowerCase();
  const isSupported = extension
    ? supported.extensions.includes(extension)
    : supported.mimeTypes.includes(mimeType);

  if (!isSupported) {
    return { reason: 'unsupported-type', status: 'refused' };
  }

  if (file.size <= 0) {
    return { reason: 'empty', status: 'refused' };
  }

  if (file.size > maxBytes) {
    return { reason: 'too-large', status: 'refused' };
  }

  return {
    file,
    mimeType:
      mimeType ||
      (extension ? EXTENSION_MIME_TYPES[extension] : undefined) ||
      'application/octet-stream',
    status: 'accepted',
  };
};
