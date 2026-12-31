import { StyleSheet, Text, View } from 'react-native';

import {
  AGENT_PERMISSION_COPY,
  AGENT_TOOLS_SETTINGS_COPY,
  REQUIRED_PERMISSIONS,
  type AgentPermission,
  type AgentPermissionAnswer,
  type AgentPermissionAnswers,
} from '../../agent-tools/permissions/agent-permission-model';
import {
  agentPermissionStore,
  useAgentPermissions,
} from '../../agent-tools/permissions/agent-permission-store';
import { SwitchRow } from '../../components/switch-row';
import { appTheme } from '../../utils/theme';

const PERMISSIONS: readonly AgentPermission[] = ['look', 'add'];

type AgentToolsSectionViewProps = {
  answers: AgentPermissionAnswers;
  onAnswer: (
    permission: AgentPermission,
    answer: AgentPermissionAnswer,
  ) => void;
};

/** The switches, given their data so they render without browser storage. */
export const AgentToolsSectionView = ({
  answers,
  onAnswer,
}: AgentToolsSectionViewProps) => (
  <View style={styles.section}>
    <Text style={styles.body}>{AGENT_TOOLS_SETTINGS_COPY.body}</Text>
    {PERMISSIONS.map((permission) => {
      const copy = AGENT_PERMISSION_COPY[permission];

      return (
        <SwitchRow
          checked={answers[permission] === 'allowed'}
          detail={copy.settingsDetail}
          disabled={REQUIRED_PERMISSIONS[permission].some(
            (needed) => needed !== permission && answers[needed] !== 'allowed',
          )}
          key={permission}
          onToggle={(checked) => {
            onAnswer(permission, checked ? 'allowed' : 'refused');
          }}
          title={copy.settingsTitle}
        />
      );
    })}
  </View>
);

// Where the answers given to the permission sheet are seen and changed.
export const AgentToolsSection = () => {
  const { answers } = useAgentPermissions();

  void agentPermissionStore.hydrate();

  return (
    <AgentToolsSectionView
      answers={answers}
      onAnswer={(permission, answer) => {
        void agentPermissionStore.set(permission, answer);
      }}
    />
  );
};

const styles = StyleSheet.create({
  body: {
    color: appTheme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  section: { gap: appTheme.space.lg },
});
