import {
  getDriveAuthorizationState,
  type DriveAuthorizationState,
} from '@org/google-drive';
import * as Google from 'expo-auth-session/providers/google';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import {
  getGoogleAuthClientId,
  runtimeConfig,
} from '../../../../config/runtime';
import {
  clearDriveAuthorizationState,
  createExpiredDriveAuthorizationState,
  getDriveAuthorizationStatusCopy,
  hasDriveWriteAccess,
  persistDriveAuthorizationState,
  resolveDriveAuthorizationResult,
  resolveWebAuthRedirectUri,
  restoreDriveAuthorizationState,
} from '../utils/authorization';
import {
  createAuthorizationSessionStore,
  type WebStorageLike,
} from '../utils/authorization-session-store';
import { driveAuthorizationLog } from '../utils/drive-auth-debug-log';

WebBrowser.maybeCompleteAuthSession();

const FALLBACK_GOOGLE_CLIENT_ID = 'missing-google-client-id';

const resolveBrowserStorage = (): WebStorageLike | null => {
  try {
    return (
      (globalThis as { localStorage?: WebStorageLike }).localStorage ?? null
    );
  } catch {
    return null;
  }
};

const authorizationSessionStore = createAuthorizationSessionStore({
  platform: Platform.OS,
  secureStore: SecureStore,
  webStorage: resolveBrowserStorage(),
});

const createInitialAuthorizationState = (): DriveAuthorizationState => {
  return getDriveAuthorizationState({
    scope: runtimeConfig.google.driveScope,
  });
};

const resolveGoogleRedirectUri = () => {
  if (Platform.OS !== 'web') {
    return undefined;
  }

  try {
    return resolveWebAuthRedirectUri(
      (
        globalThis as {
          location?: {
            origin?: string;
            pathname?: string;
          };
        }
      ).location,
    );
  } catch {
    return undefined;
  }
};

export const useGoogleDriveAuthorization = () => {
  const [authState, setAuthState] = useState<DriveAuthorizationState>(
    createInitialAuthorizationState,
  );
  const [isRestoring, setIsRestoring] = useState(true);
  const [isAuthorizing, setIsAuthorizing] = useState(false);
  const [isSavingSession, setIsSavingSession] = useState(false);
  const [lastIssue, setLastIssue] = useState<string | null>(null);

  const googleClientId = getGoogleAuthClientId();
  const googleAuthConfigured = Boolean(googleClientId);
  const googleRedirectUri = resolveGoogleRedirectUri();

  const [request, response, promptAsync] = Google.useAuthRequest({
    clientId: googleClientId ?? FALLBACK_GOOGLE_CLIENT_ID,
    redirectUri: googleRedirectUri,
    scopes: [
      runtimeConfig.google.driveScope,
      runtimeConfig.google.driveWriteScope,
    ],
    selectAccount: true,
  });
  useEffect(() => {
    driveAuthorizationLog.note(authState);
  }, [authState]);

  const persistAuthorizedState = useCallback(
    (nextState: DriveAuthorizationState) => {
      setLastIssue(null);
      setAuthState(nextState);
      setIsSavingSession(true);
      void persistDriveAuthorizationState(
        authorizationSessionStore,
        nextState,
      ).finally(() => {
        setIsSavingSession(false);
      });
    },
    [],
  );

  useEffect(() => {
    let isCancelled = false;

    const restoreSession = async () => {
      try {
        const restoredState = await restoreDriveAuthorizationState(
          authorizationSessionStore,
          runtimeConfig.google.driveScope,
        );

        if (!isCancelled) {
          setAuthState(restoredState);
        }
      } finally {
        if (!isCancelled) {
          setIsRestoring(false);
        }
      }
    };

    void restoreSession();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    const outcome = resolveDriveAuthorizationResult(
      response,
      runtimeConfig.google.driveScope,
    );

    if (!outcome) {
      return;
    }

    setIsAuthorizing(false);

    if (outcome.kind === 'dismissed') {
      driveAuthorizationLog.step('sign-in-dismissed');
      return;
    }

    if (outcome.kind === 'failed') {
      driveAuthorizationLog.step('sign-in-failed', { error: outcome.message });
      setLastIssue(outcome.message);
      setAuthState((currentState) => {
        return getDriveAuthorizationState({
          accessToken: currentState.accessToken,
          expiresAt: currentState.expiresAt,
          scope: currentState.scope,
          error: outcome.message,
        });
      });
      return;
    }

    driveAuthorizationLog.step('sign-in-finished');
    persistAuthorizedState(outcome.state);
  }, [persistAuthorizedState, response]);

  // No silent reconnect: a sign-in window opens only from a tap on a reconnect
  // control (`startAuthorization`). An automatic attempt had to open a popup
  // without a tap, which browsers block and which surprised the user (tasks
  // 8.29, 8.82).

  const startAuthorization = async () => {
    if (
      !googleAuthConfigured ||
      !request ||
      isRestoring ||
      isAuthorizing ||
      isSavingSession
    ) {
      return;
    }

    setLastIssue(null);
    setIsAuthorizing(true);
    driveAuthorizationLog.step('sign-in-started');

    try {
      await promptAsync();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Google Drive authorization failed.';

      driveAuthorizationLog.step('sign-in-failed', { error: message });
      setLastIssue(message);
      setAuthState((currentState) => {
        return getDriveAuthorizationState({
          accessToken: currentState.accessToken,
          expiresAt: currentState.expiresAt,
          scope: currentState.scope,
          error: message,
        });
      });
      setIsAuthorizing(false);
    }
  };

  const clearAuthorization = async () => {
    driveAuthorizationLog.step('signed-out');
    setLastIssue(null);
    setIsSavingSession(true);

    try {
      const nextState = await clearDriveAuthorizationState(
        authorizationSessionStore,
        runtimeConfig.google.driveScope,
      );
      setAuthState(nextState);
    } finally {
      setIsSavingSession(false);
    }
  };

  const expireAuthorization = useCallback(() => {
    const nextState = createExpiredDriveAuthorizationState(authState);

    // A Drive call was refused: the session ran out or was revoked.
    driveAuthorizationLog.step('session-expired');
    setLastIssue(null);
    setAuthState(nextState);
    setIsSavingSession(true);
    void persistDriveAuthorizationState(
      authorizationSessionStore,
      nextState,
    ).finally(() => {
      setIsSavingSession(false);
    });
  }, [authState]);

  return {
    authState,
    canClearAuthorization:
      !isRestoring &&
      !isAuthorizing &&
      !isSavingSession &&
      authState.status !== 'unconfigured',
    canStartAuthorization:
      googleAuthConfigured &&
      Boolean(request) &&
      !isRestoring &&
      !isAuthorizing &&
      !isSavingSession,
    clearAuthorization,
    expireAuthorization,
    googleAuthConfigured,
    hasWriteAccess: hasDriveWriteAccess(authState),
    isBusy: isRestoring || isAuthorizing || isSavingSession,
    requestReady: Boolean(request),
    startAuthorization,
    statusCopy: getDriveAuthorizationStatusCopy(authState, {
      googleAuthConfigured,
      lastIssue,
    }),
  };
};
