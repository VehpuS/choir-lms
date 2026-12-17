import type { DeviceTrackFolderTarget } from './device-track-flow-model';

/** The library folder a track added from this device is filed in. */
export type DeviceTrackRequest = DeviceTrackFolderTarget;

type Listener = (request: DeviceTrackRequest) => void;

// The Files create menu asks for `Add from this device`; the host, mounted
// once with the library and the Drive session, opens the sheet.
const listeners = new Set<Listener>();

export const requestDeviceTrackAdd = (request: DeviceTrackRequest) => {
  listeners.forEach((listener) => {
    listener(request);
  });
};

export const subscribeToDeviceTrackRequests = (listener: Listener) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};
