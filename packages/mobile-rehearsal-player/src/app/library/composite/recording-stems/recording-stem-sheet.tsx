import { StyleSheet, Text, View } from 'react-native';

import { appTheme } from '../../../utils/theme';
import { BottomSheetSurface } from '../../components/bottom-sheet-surface';
import {
  MenuGroup,
  MenuRow,
} from '../../components/options-menu-sheet/menu-group';
import {
  PICKER_CANCEL_LABEL,
  type RecordingStemPickerRow,
} from './recording-stem-model';

const { colors, space, type } = appTheme;

type RecordingStemSheetProps = {
  title: string;
  rows: readonly RecordingStemPickerRow[] | null;
  emptyMessage: string;
  onCancel: () => void;
  onChoose: (id: string) => void;
};

/** A list of recordings or composites to pair; rows that cannot be chosen say why. */
export const RecordingStemSheet = ({
  emptyMessage,
  onCancel,
  onChoose,
  rows,
  title,
}: RecordingStemSheetProps) => (
  <BottomSheetSurface
    footer={
      <MenuGroup>
        <MenuRow label={PICKER_CANCEL_LABEL} onPress={onCancel} />
      </MenuGroup>
    }
    isVisible={true}
    onClose={onCancel}
    scrollable={true}
    title={title}
  >
    <View style={styles.body}>
      {rows === null ? null : rows.length === 0 ? (
        <Text style={styles.empty}>{emptyMessage}</Text>
      ) : (
        <MenuGroup>
          {rows.map((row) => (
            <MenuRow
              accessibilityLabel={row.accessibilityLabel}
              align="leading"
              disabled={row.disabledReason !== undefined}
              key={row.id}
              label={row.label}
              meta={row.meta}
              onPress={() => onChoose(row.id)}
            />
          ))}
        </MenuGroup>
      )}
    </View>
  </BottomSheetSurface>
);

const styles = StyleSheet.create({
  body: { gap: space.md },
  empty: { ...type.rowMeta, color: colors.textMuted },
});
