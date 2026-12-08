import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';

import { OverflowMenuTrigger } from '../../../../components/overflow-menu-trigger';
import { appTheme } from '../../../../utils/theme';
import { OptionsMenuSheet } from '../../options-menu-sheet';
import {
  describeFolderBrowserSearchPlaceholder,
  describeFolderBrowserSearchScopes,
  type FolderBrowserSearchCopyOptions,
} from '../model/search-copy';
import type { FolderBrowserSearchScope } from '../use-folder-browser';

type FolderBrowserSearchBarProps = {
  copy: FolderBrowserSearchCopyOptions;
  draftQuery: string;
  onBlur: () => void;
  onChangeDraft: (text: string) => void;
  onChooseScope: (scope: FolderBrowserSearchScope) => void;
  onFocus: () => void;
  onSubmit: (text: string) => void;
  scope: FolderBrowserSearchScope;
};

const SCOPES: readonly FolderBrowserSearchScope[] = ['folder', 'everywhere'];
// Native closes the keyboard on Enter so the results show. On the web the
// field keeps focus, as web search fields do: a blur drops focus to the page,
// and a sheet still fading in would then put it on its first control, where
// the next Enter presses it (unified-folder-browser F.5).
const BLURS_ON_SUBMIT = Platform.OS !== 'web';

/**
 * The search field. Inside a folder, a menu beside it chooses where the search
 * runs: that folder and its subfolders, or everywhere (the sheet music
 * picker's scoped search, now in every folder browser).
 */
export const FolderBrowserSearchBar = ({
  copy,
  draftQuery,
  onBlur,
  onChangeDraft,
  onChooseScope,
  onFocus,
  onSubmit,
  scope,
}: FolderBrowserSearchBarProps) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const placeholder = describeFolderBrowserSearchPlaceholder(scope, copy);
  const scopeLabels = describeFolderBrowserSearchScopes(copy);

  return (
    <View style={styles.row}>
      <TextInput
        accessibilityLabel={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        blurOnSubmit={BLURS_ON_SUBMIT}
        onBlur={onBlur}
        onChangeText={onChangeDraft}
        onFocus={onFocus}
        // Submit the field's own text: a quick type-then-Enter can arrive
        // before the draft state from the last keystroke has rendered.
        onSubmitEditing={({ nativeEvent }) => onSubmit(nativeEvent.text)}
        placeholder={placeholder}
        placeholderTextColor={appTheme.colors.textFaint}
        returnKeyType="search"
        style={styles.field}
        value={draftQuery}
      />
      {copy.folderName ? (
        <>
          <OverflowMenuTrigger
            accessibilityLabel="Search options"
            onPress={() => setIsMenuOpen(true)}
            style={styles.trigger}
          />
          <OptionsMenuSheet
            actions={SCOPES.map((option) => ({
              id: `search-${option}`,
              label: scopeLabels[option],
              onPress: () => {
                setIsMenuOpen(false);
                onChooseScope(option);
              },
              tone: scope === option ? 'primary' : 'secondary',
            }))}
            isVisible={isMenuOpen}
            onClose={() => setIsMenuOpen(false)}
            title="Search where?"
          />
        </>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  field: {
    flex: 1,
    minHeight: appTheme.space.touchTarget,
    borderWidth: 1,
    borderColor: appTheme.colors.borderChip,
    borderRadius: appTheme.radius.md,
    paddingHorizontal: appTheme.space.md,
    color: appTheme.colors.text,
    fontSize: appTheme.type.input.fontSize,
    backgroundColor: appTheme.colors.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: appTheme.space.xs,
  },
  // The shared trigger is absolutely placed by default; here it sits in the row.
  trigger: {
    position: 'relative',
    right: 0,
    top: 0,
  },
});
