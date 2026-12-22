import { StyleSheet, Text, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import { AllowSavingStep } from '../../sheet-music/save-to-drive/allow-saving-step';
import { describeAllowSavingStep } from '../../sheet-music/save-to-drive/allow-saving-step-model';
import {
  describeDeviceTrackHelp,
  describeDeviceTrackRefusal,
} from '../device-track-file-model';
import {
  describeDeviceTrackFailure,
  describeDeviceTrackUpload,
  type DeviceTrackFlowState,
} from '../device-track-flow-model';

export type DeviceTrackPanelProps = {
  /** Where the new track goes in the library, e.g. `Files` or a folder name. */
  destinationLabel: string;
  /** True once the user has been through the Google permission screen. */
  hasAskedForPermission: boolean;
  hasWriteAccess: boolean;
  isAuthorizing: boolean;
  onAllowSaving: () => void;
  onCancelUpload: () => void;
  onChangeFolder: () => void;
  onChooseFile: () => void;
  onClose: () => void;
  onRetry: () => void;
  state: DeviceTrackFlowState;
};

/**
 * The body of the `Add from this device` sheet for every step but the folder
 * choice (its own sheet): the permission step, the file step, the upload with
 * its progress and cancel, a failure with its next step, and the result.
 */
export const DeviceTrackPanel = (props: DeviceTrackPanelProps) => {
  const { state } = props;

  if (state.step === 'folder') {
    return null;
  }

  if (!props.hasWriteAccess && state.step !== 'added') {
    const step = describeAllowSavingStep({
      hasAskedForPermission:
        props.hasAskedForPermission && !props.isAuthorizing,
      hasWriteAccess: false,
    });

    return step.state === 'ready' ? null : (
      <View style={styles.stack}>
        <AllowSavingStep
          isBusy={props.isAuthorizing}
          onAllow={props.onAllowSaving}
          step={step}
        />
        <OutlinedActionButton
          accessibilityLabel="Back"
          label="Back"
          onPress={props.onClose}
        />
      </View>
    );
  }

  if (state.step === 'uploading' || state.step === 'adding') {
    return (
      <View style={styles.stack}>
        <Text accessibilityLiveRegion="polite" style={styles.title}>
          {state.step === 'adding'
            ? `Adding ${state.file?.file.name ?? 'the file'} to ${props.destinationLabel}…`
            : describeDeviceTrackUpload(state)}
        </Text>
        <Text style={styles.copy}>
          Keep this page open until it has saved. Nothing is added to the
          library until then.
        </Text>
        {state.step === 'uploading' ? (
          <OutlinedActionButton
            accessibilityLabel="Cancel"
            label="Cancel"
            onPress={props.onCancelUpload}
          />
        ) : null}
      </View>
    );
  }

  if (state.step === 'failed' && state.failure) {
    const copy = describeDeviceTrackFailure(state.failure);
    const actions = {
      'allow-saving': props.onAllowSaving,
      'change-folder': props.onChangeFolder,
      close: props.onClose,
      retry: props.onRetry,
    };

    return (
      <View accessibilityRole="alert" style={styles.stack}>
        <Text style={styles.title}>{copy.title}</Text>
        <Text style={styles.copy}>{copy.message}</Text>
        <View style={styles.row}>
          <OutlinedActionButton
            accessibilityLabel={copy.actionLabel}
            label={copy.actionLabel}
            onPress={actions[copy.action]}
            variant="accent"
          />
          {copy.action === 'close' ? null : (
            <OutlinedActionButton
              accessibilityLabel="Cancel"
              label="Cancel"
              onPress={props.onClose}
            />
          )}
        </View>
      </View>
    );
  }

  if (state.step === 'added') {
    return (
      <View style={styles.stack}>
        <Text accessibilityRole="alert" style={styles.title}>
          {`Added to ${props.destinationLabel}`}
        </Text>
        <Text style={styles.copy}>
          {`${state.uploaded?.name ?? 'The file'} is saved in ${state.target?.folderName ?? 'your Drive'} and plays like any other track.`}
        </Text>
        <OutlinedActionButton
          accessibilityLabel="Done"
          label="Done"
          onPress={props.onClose}
          variant="accent"
        />
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      <Text style={styles.title}>Choose an audio file</Text>
      <Text style={styles.copy}>{describeDeviceTrackHelp()}</Text>
      {state.refusal ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {describeDeviceTrackRefusal(state.refusal)}
        </Text>
      ) : null}
      <OutlinedActionButton
        icon="folder-outline"
        accessibilityLabel="Choose file"
        label="Choose file"
        onPress={props.onChooseFile}
        variant="accent"
      />
      <OutlinedActionButton
        accessibilityLabel="Cancel"
        label="Cancel"
        onPress={props.onClose}
      />
    </View>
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
  row: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  stack: {
    alignItems: 'flex-start',
    gap: appTheme.space.sm,
  },
  title: {
    ...appTheme.type.rowTitle,
    color: appTheme.colors.text,
  },
});
