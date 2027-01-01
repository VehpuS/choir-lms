import { ScrollView, StyleSheet, Text } from 'react-native';

import { AppIcon } from '../../../components/app-icon';
import { darkScrollbarStyle } from '../../../components/dark-scrollbar';
import { appTheme } from '../../../utils/theme';
import { AttachListRow } from './attach-list-row';
import {
  COMPOSITE_LABEL,
  filterAttachTargets,
  type AttachTarget,
} from './attach-targets';

type AttachTargetListProps = {
  /** The ticked ones, by `attachTargetKey`. */
  chosen: ReadonlySet<string>;
  isDisabled: boolean;
  onToggle: (target: AttachTarget) => void;
  query: string;
  targets: readonly AttachTarget[];
};

const ICON_SIZE = 22;

export const attachTargetKey = ({ id, kind }: AttachTarget) => `${kind}:${id}`;

/** Tracks and composites to tick; one that has the file is ticked for good. */
export const AttachTargetList = ({
  chosen,
  isDisabled,
  onToggle,
  query,
  targets,
}: AttachTargetListProps) => {
  const shown = filterAttachTargets(targets, query);

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={[darkScrollbarStyle, styles.list]}
    >
      {shown.length === 0 && targets.length > 0 ? (
        <Text style={styles.note}>{`No track matches “${query.trim()}”.`}</Text>
      ) : null}
      {shown.map((target) => {
        const isChecked =
          target.refusal?.hasFile === true ||
          chosen.has(attachTargetKey(target));

        return (
          <AttachListRow
            checked={isChecked}
            detail={
              target.refusal?.reason ??
              (target.kind === 'composite' ? COMPOSITE_LABEL : undefined)
            }
            disabled={target.refusal !== undefined || isDisabled}
            key={attachTargetKey(target)}
            leading={
              <AppIcon
                color={
                  isChecked && !target.refusal
                    ? appTheme.colors.accentText
                    : appTheme.colors.textFaint
                }
                name={isChecked ? 'check-circle' : 'circle-outline'}
                size={ICON_SIZE}
              />
            }
            name={target.name}
            onPress={() => onToggle(target)}
          />
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  note: {
    ...appTheme.type.body,
    color: appTheme.colors.textMuted,
  },
});
