import { Linking, StyleSheet, View } from 'react-native';

import type { DriveAuthorizationStatusCopy } from '../../utils/authorization';
import { PRIVACY_PAGE_URL } from '../../../../../config/site';
import { isOfflineStorageSupported } from '../../../../library/offline/offline-actions';
import { offlineFilesNavigationStore } from '../../../../screens/offline-files/offline-files-navigation-store';
import { settingsNavigationStore } from '../../../../screens/settings/settings-navigation-store';
import { requestBundleFlow } from '../../../../library/bundle/bundle-flow-request';
import { DriveSessionMenuPanel } from './drive-session-menu-panel';
import { useForgetSessionPrompt } from './use-forget-session-prompt';
import { DriveSessionMenuTrigger } from './drive-session-menu-trigger';
import { useEscapeToDismiss } from '../../../../components/escape-to-dismiss/use-escape-to-dismiss';

type DriveSessionMenuProps = {
  canClearAuthorization: boolean;
  canStartAuthorization: boolean;
  isBusy: boolean;
  isVisible: boolean;
  onClearAuthorization: () => void;
  onStartAuthorization: () => void;
  onToggleVisibility: () => void;
  statusCopy: DriveAuthorizationStatusCopy;
};

export const DriveSessionMenu = ({
  canClearAuthorization,
  canStartAuthorization,
  isBusy,
  isVisible,
  onClearAuthorization,
  onStartAuthorization,
  onToggleVisibility,
  statusCopy,
}: DriveSessionMenuProps) => {
  useEscapeToDismiss(isVisible, onToggleVisibility);
  const forgetSession = useForgetSessionPrompt(onClearAuthorization);

  return (
    <View style={styles.container}>
      <DriveSessionMenuTrigger
        isVisible={isVisible}
        onToggleVisibility={onToggleVisibility}
        tone={statusCopy.tone}
      />

      {isVisible ? (
        <DriveSessionMenuPanel
          canClearAuthorization={canClearAuthorization}
          canStartAuthorization={canStartAuthorization}
          isBusy={isBusy}
          onClearAuthorization={forgetSession.requestForget}
          onOpenBundleFlow={(kind) => {
            onToggleVisibility();
            requestBundleFlow({ kind });
          }}
          onOpenOfflineFiles={
            isOfflineStorageSupported
              ? () => {
                  onToggleVisibility();
                  offlineFilesNavigationStore.open();
                }
              : undefined
          }
          onOpenPrivacy={() => {
            onToggleVisibility();
            void Linking.openURL(PRIVACY_PAGE_URL);
          }}
          onOpenSettings={() => {
            // The menu is open, so toggling closes it before Settings shows.
            onToggleVisibility();
            settingsNavigationStore.open();
          }}
          onStartAuthorization={onStartAuthorization}
          statusCopy={statusCopy}
        />
      ) : null}
      {forgetSession.dialog}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    zIndex: 30,
  },
});
