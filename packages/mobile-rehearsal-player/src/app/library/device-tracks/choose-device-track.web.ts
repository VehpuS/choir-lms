import {
  buildDeviceTrackAccept,
  type DeviceTrackChoice,
  type DeviceTrackFile,
} from './device-track-file-model';

export const CAN_ADD_DEVICE_TRACKS = true;

// The parts of the DOM used here; the app's TypeScript config has no DOM lib.
type BrowserBlob = { arrayBuffer(): Promise<ArrayBuffer> };

type BrowserFile = {
  name: string;
  size: number;
  slice(start: number, end: number): BrowserBlob;
  type: string;
};

export type TrackFileInput = {
  accept: string;
  addEventListener(type: 'cancel' | 'change', listener: () => void): void;
  click(): void;
  files: ArrayLike<BrowserFile> | null;
  type: string;
};

const toDeviceTrackFile = (file: BrowserFile): DeviceTrackFile => ({
  mimeType: file.type,
  name: file.name,
  readRange: async (start, end) =>
    new Uint8Array(await file.slice(start, end).arrayBuffer()),
  size: file.size,
});

/** Resolves once the user picks an audio file or dismisses the chooser. */
export const chooseTrackWithInput = (
  input: TrackFileInput,
  accept: string = buildDeviceTrackAccept(),
): Promise<DeviceTrackChoice> => {
  return new Promise((resolve) => {
    input.type = 'file';
    input.accept = accept;
    input.addEventListener('change', () => {
      const file = input.files?.[0];

      resolve(
        file
          ? { file: toDeviceTrackFile(file), status: 'chosen' }
          : { status: 'cancelled' },
      );
    });
    // Browsers report a dismissed chooser with `cancel`.
    input.addEventListener('cancel', () => resolve({ status: 'cancelled' }));
    input.click();
  });
};

/**
 * Opens the browser's file chooser for an audio file. It must be called from a
 * tap, or the browser blocks it.
 */
export const chooseDeviceTrack = (): Promise<DeviceTrackChoice> => {
  const browserDocument = (
    globalThis as {
      document?: { createElement(tag: 'input'): TrackFileInput };
    }
  ).document;

  return browserDocument
    ? chooseTrackWithInput(browserDocument.createElement('input'))
    : Promise.resolve({ status: 'unsupported' });
};
