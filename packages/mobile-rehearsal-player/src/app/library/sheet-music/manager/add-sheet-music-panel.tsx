import type { SheetMusicSource } from '@org/audio-library-models';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { darkScrollbarStyle } from '../../../components/dark-scrollbar';
import { appTheme } from '../../../utils/theme';
import { SearchSourceButton } from '../../search-sources/search-source-button';
import type { SheetMusicSearchSuggestion } from '../sheet-music-search-terms';
import { resolveLinkAddition, type LinkAddition } from './model';

type AddSheetMusicPanelProps = {
  /** The button that leaves the choices; `Back` where a list is behind them. */
  backLabel?: string;
  describeDuplicate?: (existing: SheetMusicSource) => string;
  /** The track's sources, so a link it already has is refused. */
  existingSources: readonly SheetMusicSource[];
  /** Saves a file from this device to Drive; offered on the web only. */
  onChooseDevice?: () => void;
  /** Offered once the Drive picker exists; hidden while it is absent. */
  onChooseDrive?: () => void;
  /** Takes a score the library has; hidden while it has none, and in the library itself. */
  onChooseLibrary?: () => void;
  onAddLink: (addition: LinkAddition) => Promise<boolean>;
  onBack: () => void;
  onOpenExternal: (url: string) => void;
  /** The Title and Artist shown before the user edits them (from the track name). */
  suggestedQuery: SheetMusicSearchSuggestion;
};

type Mode = 'choices' | 'link';

/** The `Add sheet music` choices: a library score, a Drive file, a web link, or a MuseScore search. */
export const AddSheetMusicPanel = ({
  backLabel = 'Back',
  describeDuplicate,
  existingSources,
  onAddLink,
  onBack,
  onChooseDevice,
  onChooseDrive,
  onChooseLibrary,
  onOpenExternal,
  suggestedQuery,
}: AddSheetMusicPanelProps) => {
  const [mode, setMode] = useState<Mode>('choices');
  const [title, setTitle] = useState(suggestedQuery.title);
  const [artist, setArtist] = useState(suggestedQuery.artist);
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  if (mode === 'link') {
    const submit = async () => {
      const result = resolveLinkAddition({
        describeDuplicate,
        existing: existingSources,
        label,
        url,
      });

      if (result.status === 'refused') {
        setMessage(result.message);
        return;
      }

      setIsAdding(true);
      const wasAdded = await onAddLink(result.addition);

      setIsAdding(false);
      setMessage(wasAdded ? null : 'The link could not be added. Try again.');
    };

    return (
      <>
        <ScrollView
          contentContainerStyle={styles.stack}
          keyboardShouldPersistTaps="handled"
          style={[darkScrollbarStyle, styles.scroll]}
        >
          <TextInput
            accessibilityLabel="Web link"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            onChangeText={(text) => {
              setUrl(text);
              setMessage(null);
            }}
            placeholder="https://"
            placeholderTextColor={appTheme.colors.textFaint}
            style={styles.field}
            value={url}
          />
          <TextInput
            accessibilityLabel="Label"
            onChangeText={setLabel}
            placeholder="Label (optional)"
            placeholderTextColor={appTheme.colors.textFaint}
            style={styles.field}
            value={label}
          />
          <Text style={styles.copy}>
            Nothing is downloaded until you open it.
          </Text>
          {message ? <Text style={styles.error}>{message}</Text> : null}
        </ScrollView>
        <View style={styles.row}>
          <OutlinedActionButton
            fill
            label="Back"
            onPress={() => {
              setMode('choices');
              setMessage(null);
            }}
          />
          <OutlinedActionButton
            disabled={url.trim().length === 0}
            fill
            isBusy={isAdding}
            label="Add"
            onPress={() => {
              void submit();
            }}
            variant="accent"
          />
        </View>
      </>
    );
  }

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.stack}
        keyboardShouldPersistTaps="handled"
        style={[darkScrollbarStyle, styles.scroll]}
      >
        {onChooseLibrary ? (
          <OutlinedActionButton
            icon="sheet-music-outline"
            label="From your library"
            onPress={onChooseLibrary}
          />
        ) : null}
        {onChooseDrive ? (
          <OutlinedActionButton
            icon="folder-outline"
            label="From Google Drive"
            onPress={onChooseDrive}
          />
        ) : null}
        {onChooseDevice ? (
          <OutlinedActionButton
            icon="file-outline"
            label="From this device"
            onPress={onChooseDevice}
          />
        ) : null}
        <OutlinedActionButton
          icon="open-in-new"
          label="From a web link"
          onPress={() => {
            setMode('link');
          }}
        />

        <Text style={styles.heading}>Search for a score</Text>
        <TextInput
          accessibilityLabel="Title"
          autoCorrect={false}
          onChangeText={setTitle}
          placeholder="Title"
          placeholderTextColor={appTheme.colors.textFaint}
          style={styles.field}
          value={title}
        />
        <TextInput
          accessibilityLabel="Artist"
          autoCorrect={false}
          onChangeText={setArtist}
          placeholder="Artist"
          placeholderTextColor={appTheme.colors.textFaint}
          style={styles.field}
          value={artist}
        />
        <SearchSourceButton
          disabled={title.trim().length === 0}
          kind="sheet-music"
          onOpen={onOpenExternal}
          query={{ artist, title }}
        />
        <Text style={styles.copy}>
          Opens your browser. Bring a link or an exported file back here; the
          app never downloads from these sites.
        </Text>
      </ScrollView>
      <OutlinedActionButton label={backLabel} onPress={onBack} />
    </>
  );
};

const styles = StyleSheet.create({
  copy: {
    ...appTheme.type.body,
    color: appTheme.colors.textMuted,
    lineHeight: 20,
  },
  error: {
    ...appTheme.type.body,
    color: appTheme.colors.danger,
    lineHeight: 20,
  },
  field: {
    minHeight: appTheme.space.touchTarget,
    borderWidth: 1,
    borderColor: appTheme.colors.borderChip,
    borderRadius: appTheme.radius.md,
    paddingHorizontal: appTheme.space.md,
    color: appTheme.colors.text,
    fontSize: appTheme.type.input.fontSize,
    backgroundColor: appTheme.colors.surface,
  },
  heading: {
    ...appTheme.type.body,
    color: appTheme.colors.text,
    fontWeight: '600',
    marginTop: appTheme.space.xs,
  },
  row: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  // Shrinks under the sheet's height cap so Back and Add stay on screen.
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  stack: {
    gap: appTheme.space.sm,
  },
});
