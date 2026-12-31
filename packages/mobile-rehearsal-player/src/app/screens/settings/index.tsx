import { useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { canOfferAgentTools } from '../../agent-tools/agent-tools-support';
import { FloatingVideoSpacer } from '../../components/floating-video/floating-video-spacer';
import { canShareDebugLog } from '../../components/debug-log/debug-log-share';
import { DestinationHeader } from '../../components/destination-header';
import { useEscapeToDismiss } from '../../components/escape-to-dismiss/use-escape-to-dismiss';
import { useFocusOnMount } from '../../components/focus-on-mount/use-focus-on-mount';
import { SurfaceIconButton } from '../../components/surface-icon-button';
import { isOfflineStorageSupported } from '../../library/offline/offline-actions';
import { CAN_PLAY_YOUTUBE } from '../../library/youtube/player/youtube-iframe-api';
import { pianoCapabilities } from '../../library/piano/piano-capabilities';
import { pitchCapabilities } from '../../library/pitch/pitch-capabilities';
import { recordingsStorageSupported } from '../../library/recording/recording-capabilities';
import { scrollGutterStyles } from '../../components/scroll-gutter';
import { darkScrollbarStyle } from '../../components/dark-scrollbar';
import { appTheme } from '../../utils/theme';
import { AgentToolsSection } from './agent-tools-section';
import { BulkSelectionsSection } from './bulk-selections-section';
import { DebugLogSection } from './debug-log-section';
import { CategoryList } from './category-list';
import {
  SETTINGS_COPY,
  findSettingsCategory,
  visibleSettingsCategories,
} from './model';
import { IntrosSection } from './intros-section';
import { YouTubeSection } from './youtube-section';
import { MyPartsSection } from './my-parts-section';
import { OfflineStorageSection } from './offline-storage-section';
import { PianoSection } from './piano-section';
import { MicrophoneSection } from './microphone-section';
import { PitchSection } from './pitch-section';
import { RecordingsSection } from './recordings-section';
import { RenamingSection } from './renaming-section';
import { SearchSourcesSection } from './search-sources-section';
import {
  settingsNavigationStore,
  useSettingsPage,
  type SettingsCategoryKey,
} from './settings-navigation-store';

const renderCategoryPage = (page: SettingsCategoryKey) => {
  switch (page) {
    case 'agent-tools':
      return <AgentToolsSection />;
    case 'bulk-selections':
      return <BulkSelectionsSection />;
    case 'intros':
      return <IntrosSection />;
    case 'youtube':
      return <YouTubeSection />;
    case 'debug-log':
      return <DebugLogSection />;
    case 'piano':
      return <PianoSection />;
    case 'pitch':
      return <PitchSection />;
    case 'microphone':
      return <MicrophoneSection />;
    case 'my-parts':
      return <MyPartsSection />;
    case 'offline-storage':
      return <OfflineStorageSection />;
    case 'recordings':
      return <RecordingsSection />;
    case 'renaming':
      return <RenamingSection />;
    case 'search-sources':
      return (
        <>
          <SearchSourcesSection kind="sheet-music" />
          <SearchSourcesSection kind="lyrics" />
        </>
      );
  }
};

// Settings is a category list; each category opens its own page so no screen
// scrolls through every option (task 1.8).
export const SettingsScreen = () => {
  const page = useSettingsPage();
  const screenRef = useRef<View>(null);
  const category = page === null ? undefined : findSettingsCategory(page);

  // An overlay needs its own way out and its own focus: Escape or the back
  // button steps from a page to the list, then closes it, and focus moves in
  // so keyboard and screen-reader users do not stay on the page underneath
  // (task 8.70).
  useEscapeToDismiss(true, settingsNavigationStore.back);
  useFocusOnMount(screenRef);

  return (
    <View
      accessibilityLabel={category?.title ?? SETTINGS_COPY.title}
      accessible={false}
      ref={screenRef}
      style={styles.screen}
      tabIndex={-1}
    >
      <DestinationHeader
        title={category?.title ?? SETTINGS_COPY.title}
        trailingAction={
          <View style={styles.actions}>
            {category ? (
              <SurfaceIconButton
                accessibilityLabel={SETTINGS_COPY.backLabel}
                icon="chevron-left"
                onPress={settingsNavigationStore.back}
              />
            ) : null}
            <SurfaceIconButton
              accessibilityLabel={SETTINGS_COPY.closeLabel}
              icon="close"
              onPress={settingsNavigationStore.close}
            />
          </View>
        }
      />
      <ScrollView
        // The forms sit low on the screen: lift them above the keyboard on iOS and
        // let the first tap reach `Add` instead of only closing the keyboard.
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.content, scrollGutterStyles.content]}
        keyboardShouldPersistTaps="handled"
        style={[darkScrollbarStyle, scrollGutterStyles.scrollView]}
      >
        {category && page ? (
          renderCategoryPage(page)
        ) : (
          <CategoryList
            categories={visibleSettingsCategories({
              canOfferAgentTools: canOfferAgentTools(),
              canListenForPitch: pitchCapabilities().canListen,
              canShareDebugLog: canShareDebugLog(),
              canPlayPiano: pianoCapabilities().canPlay,
              canStoreOffline: isOfflineStorageSupported,
              canStoreRecordings: recordingsStorageSupported(),
              canPlayYouTube: CAN_PLAY_YOUTUBE,
            })}
            onSelect={(next) => {
              settingsNavigationStore.openPage(next.key);
            }}
          />
        )}
        <FloatingVideoSpacer />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  content: {
    gap: appTheme.space.lg,
    paddingBottom: appTheme.space.xl,
  },
  screen: {
    backgroundColor: appTheme.colors.bg,
    flex: 1,
    paddingHorizontal: appTheme.space.screenInset,
  },
});
