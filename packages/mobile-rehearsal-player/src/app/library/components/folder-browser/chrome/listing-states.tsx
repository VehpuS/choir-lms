import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ariaStateProps } from '../../../../components/aria-state';
import { OutlinedActionButton } from '../../../../components/outlined-action-button';
import { appTheme } from '../../../../utils/theme';
import { ExplorerLoadingRows } from '../../explorer/explorer-loading-rows';
import { FeedbackCard } from '../../feedback-card';
import { getFolderBrowserFailureCopy } from '../model/listing-copy';
import type { FolderBrowserFailure } from '../model/types';

/** Placeholder rows in the list's place, announced once as busy. */
export const FolderBrowserLoading = () => (
  <View
    accessibilityLabel="Loading"
    accessibilityLiveRegion="polite"
    accessibilityState={{ busy: true }}
    {...ariaStateProps({ busy: true })}
  >
    <ExplorerLoadingRows />
  </View>
);

type FolderBrowserFailureCardProps = {
  onReconnect?: () => void;
  onRetry: () => void;
  reason: FolderBrowserFailure;
};

/**
 * A failed folder: `Reconnect Drive` when access lapsed, `Try again`
 * otherwise. Without a reconnect handler, a lapsed token also offers a retry.
 */
export const FolderBrowserFailureCard = ({
  onReconnect,
  onRetry,
  reason,
}: FolderBrowserFailureCardProps) => {
  const copy = getFolderBrowserFailureCopy(reason);
  const canReconnect = copy.action === 'reconnect' && onReconnect;

  return (
    <FeedbackCard
      footer={
        <OutlinedActionButton
          label={canReconnect ? copy.actionLabel : 'Try again'}
          onPress={canReconnect ? onReconnect : onRetry}
          variant="accent"
        />
      }
      message={copy.message}
      title={copy.title}
      tone="warning"
    />
  );
};

export const FolderBrowserMessage = ({ text }: { text: string }) => (
  <Text accessibilityLiveRegion="polite" style={styles.message}>
    {text}
  </Text>
);

type FolderBrowserPageFooterProps = {
  onLoadMore: () => void;
  pageStatus: 'complete' | 'has-more' | 'loading-more' | 'page-failed';
};

/** What sits under the last row while a folder pages. */
export const FolderBrowserPageFooter = ({
  onLoadMore,
  pageStatus,
}: FolderBrowserPageFooterProps) => {
  if (pageStatus === 'complete') {
    return null;
  }

  if (pageStatus === 'loading-more') {
    return (
      <View
        accessibilityLabel="Loading more"
        accessibilityLiveRegion="polite"
        style={styles.pageRow}
      >
        <ActivityIndicator color={appTheme.colors.textMuted} size="small" />
        <Text style={styles.message}>Loading more…</Text>
      </View>
    );
  }

  return (
    <View style={styles.pageRow}>
      {pageStatus === 'page-failed' ? (
        <Text style={styles.message}>The next page could not be loaded.</Text>
      ) : null}
      <OutlinedActionButton
        label={pageStatus === 'page-failed' ? 'Try again' : 'Load more'}
        onPress={onLoadMore}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  message: {
    ...appTheme.type.body,
    color: appTheme.colors.textMuted,
  },
  pageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: appTheme.space.sm,
    paddingVertical: appTheme.space.sm,
  },
});
