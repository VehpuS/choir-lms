import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import { BottomSheetSurface } from '../../components/bottom-sheet-surface';
import { AttachTargetList, attachTargetKey } from './attach-target-list';
import { countAttachTargets, type AttachTarget } from './attach-targets';

type AddToTracksSheetProps = {
  onAdd: (targets: readonly AttachTarget[]) => Promise<void>;
  onClose: () => void;
  /** The score's name. */
  scoreName: string;
  targets: readonly AttachTarget[];
};

const NOTE =
  'Each track gets its own link to the same file. Your marks show on all of them.';
/** A list shorter than this is read faster than it is searched. */
const MIN_TARGETS_TO_SEARCH = 9;

/** Picks the tracks and composites a score is added to, as many as wanted. */
export const AddToTracksSheet = ({
  onAdd,
  onClose,
  scoreName,
  targets,
}: AddToTracksSheetProps) => {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const chosenTargets = targets.filter((target) =>
    chosen.has(attachTargetKey(target)),
  );

  const toggle = (target: AttachTarget) => {
    const next = new Set(chosen);

    if (!next.delete(attachTargetKey(target))) {
      next.add(attachTargetKey(target));
    }

    setChosen(next);
  };

  return (
    <BottomSheetSurface
      eyebrow={scoreName}
      footer={
        <View style={styles.actions}>
          <OutlinedActionButton
            disabled={isAdding}
            fill
            label="Cancel"
            onPress={onClose}
          />
          <OutlinedActionButton
            disabled={chosenTargets.length === 0}
            fill
            isBusy={isAdding}
            label={
              chosenTargets.length === 0
                ? 'Add'
                : `Add to ${countAttachTargets(chosenTargets)}`
            }
            onPress={() => {
              setIsAdding(true);
              void onAdd(chosenTargets);
            }}
            variant="accent"
          />
        </View>
      }
      isVisible
      onClose={onClose}
      size="tall"
      title="Add to tracks"
    >
      <View style={styles.body}>
        <Text style={styles.note}>
          {targets.length === 0
            ? 'Your library has no tracks yet. Add one, then link this score to it.'
            : NOTE}
        </Text>
        {targets.length >= MIN_TARGETS_TO_SEARCH ? (
          <TextInput
            accessibilityLabel="Search tracks"
            autoCorrect={false}
            onChangeText={setQuery}
            placeholder="Search tracks"
            placeholderTextColor={appTheme.colors.textFaint}
            style={styles.search}
            value={query}
          />
        ) : null}
        <AttachTargetList
          chosen={chosen}
          isDisabled={isAdding}
          onToggle={toggle}
          query={query}
          targets={targets}
        />
      </View>
    </BottomSheetSurface>
  );
};

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  body: {
    flex: 1,
    minHeight: 0,
    gap: appTheme.space.sm,
  },
  note: {
    ...appTheme.type.body,
    color: appTheme.colors.textMuted,
  },
  search: {
    minHeight: appTheme.space.touchTarget,
    paddingHorizontal: appTheme.space.md,
    borderWidth: 1,
    borderColor: appTheme.colors.borderChip,
    borderRadius: appTheme.radius.md,
    color: appTheme.colors.text,
    fontSize: appTheme.type.input.fontSize,
    backgroundColor: appTheme.colors.surface,
  },
});
