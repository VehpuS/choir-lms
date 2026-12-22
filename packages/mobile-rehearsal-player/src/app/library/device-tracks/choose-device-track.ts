import type { DeviceTrackChoice } from './device-track-file-model';

/** Native has no document picker yet (follow-up F.1), so this is web only. */
export const CAN_ADD_DEVICE_TRACKS = false;

export const chooseDeviceTrack = async (): Promise<DeviceTrackChoice> => {
  return { status: 'unsupported' };
};
