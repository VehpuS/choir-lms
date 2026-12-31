import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '../../components/app-icon';
import { OutlinedActionButton } from '../../components/outlined-action-button';
import { SheetText } from '../../library/bundle/bundle-sheet-parts';
import { BottomSheetSurface } from '../../library/components/bottom-sheet-surface';
import { appTheme } from '../../utils/theme';
import {
  AGENT_PERMISSION_ACTIONS,
  AGENT_PERMISSION_COPY,
  type AgentPermission,
  type AgentPermissionAnswer,
} from './agent-permission-model';

const POINT_ICON_SIZE = 18;

type AgentPermissionSheetProps = {
  onAnswer: (answer: AgentPermissionAnswer) => void;
  onDismiss: () => void;
  permission: AgentPermission;
};

/** The question an agent's call waits on. */
export const AgentPermissionSheet = ({
  onAnswer,
  onDismiss,
  permission,
}: AgentPermissionSheetProps) => {
  const copy = AGENT_PERMISSION_COPY[permission];

  return (
    <BottomSheetSurface
      footer={
        <>
          <OutlinedActionButton
            label={AGENT_PERMISSION_ACTIONS.allow}
            onPress={() => onAnswer('allowed')}
            variant="accent"
          />
          <OutlinedActionButton
            label={AGENT_PERMISSION_ACTIONS.refuse}
            onPress={() => onAnswer('refused')}
          />
        </>
      }
      isVisible
      onClose={onDismiss}
      scrollable
      title={copy.title}
      titleNumberOfLines={0}
    >
      <SheetText>{copy.lead}</SheetText>
      <View style={styles.points}>
        {copy.points.map(({ icon, text }) => (
          <View key={text} style={styles.point}>
            <AppIcon
              color={appTheme.colors.icon}
              name={icon}
              size={POINT_ICON_SIZE}
            />
            <Text style={styles.pointText}>{text}</Text>
          </View>
        ))}
      </View>
      <SheetText>{copy.note}</SheetText>
    </BottomSheetSurface>
  );
};

const styles = StyleSheet.create({
  point: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: appTheme.space.sm,
  },
  points: { gap: appTheme.space.sm },
  pointText: {
    color: appTheme.colors.text,
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
  },
});
