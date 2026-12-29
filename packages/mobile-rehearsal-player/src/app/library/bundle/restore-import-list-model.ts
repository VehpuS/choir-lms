import type { DriveBundleListing } from '@org/google-drive';

import type {
  DriveNote,
  FlowMode,
  RestoreImportState,
} from './restore-import-state';

type Listed =
  | { status: 'ok'; bundles: DriveBundleListing[] }
  | { status: 'failed'; message: string }
  /** Google Drive is not connected, so nothing was asked. */
  | { status: 'no-session' };

const NOT_CONNECTED: DriveNote = {
  title: 'Google Drive isn’t connected',
  message:
    'Connect it from the account menu to also see libraries shared with you there.',
};

/**
 * What the sheet shows once Drive has been asked, or can't be. Where a file on
 * the device can be chosen, the list stays open without Drive and says why it
 * holds nothing from there; otherwise there is nothing to do but say so.
 */
export const toListedState = (
  listed: Listed,
  { canUseDevice, mode }: { canUseDevice: boolean; mode: FlowMode },
): RestoreImportState => {
  if (listed.status === 'ok') {
    return { step: 'list', mode, bundles: listed.bundles, driveNote: null };
  }

  const isConnected = listed.status === 'failed';

  if (canUseDevice) {
    return {
      step: 'list',
      mode,
      bundles: [],
      driveNote: isConnected
        ? { title: 'Couldn’t look in Google Drive', message: listed.message }
        : NOT_CONNECTED,
    };
  }

  return {
    step: 'failed',
    message: isConnected ? listed.message : 'Connect Google Drive first.',
    librarySafe: true,
  };
};
