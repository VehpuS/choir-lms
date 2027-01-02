import { View } from 'react-native';

import { OutlinedActionButton } from '../../components/outlined-action-button';
import { BottomSheetSurface } from '../components/bottom-sheet-surface';
import { FeedbackCard } from '../components/feedback-card';
import {
  describeRecordingRestoreChoice,
  describeReplaceConfirmation,
  pluralize,
} from './bundle-flow-model';
import { BundleDestinationPickerSheet } from './bundle-destination-picker-sheet';
import { ChoiceRow, CountTiles, SheetText } from './bundle-sheet-parts';
import { describeImportFolderName } from './import-bundle';
import {
  buildImportPreviewTiles,
  describeUncheckedFiles,
} from './import-preview-model';
import { countBundleContents } from './read-bundle';
import type { useRestoreImportFlow } from './use-restore-import-flow';

type Flow = ReturnType<typeof useRestoreImportFlow>;
type ReadOk = Extract<Flow['state'], { step: 'choose' }>['read'];

/** The picker's eyebrow: `Add “Spring concert”`, or `Add a library`. */
const describeBundleDestinationEyebrow = (read: ReadOk) =>
  read.bundle.scope.kind === 'folder'
    ? `Add “${read.bundle.scope.name}”`
    : 'Add a library';

/** A bundle's own name: its folder's, or `Library` for a whole library. */
const describeBundleLabel = (read: ReadOk) =>
  read.bundle.scope.kind === 'folder' ? read.bundle.scope.name : 'Library';

/** The recordings line of a preview or a Replace confirmation: a checkbox, a note, or nothing. */
const RecordingChoice = ({
  flow,
  read,
  restoreRecordings,
}: {
  flow: Flow;
  read: ReadOk;
  restoreRecordings: boolean;
}) => {
  const choice = describeRecordingRestoreChoice({
    count: read.bundle.recordings?.length ?? 0,
    bytes: (read.bundle.recordings ?? []).reduce(
      (total, recording) => total + recording.sizeBytes,
      0,
    ),
    supported: flow.recordingsSupported,
  });

  if (!choice) {
    return null;
  }

  return choice.kind === 'choice' ? (
    <ChoiceRow
      checked={restoreRecordings}
      detail={choice.detail}
      kind="checkbox"
      onPress={flow.toggleRestoreRecordings}
      title={choice.title}
    />
  ) : (
    <SheetText>{choice.text}</SheetText>
  );
};

const FOOTER_GAP = 8;

const Footer = ({ children }: { children: React.ReactNode }) => (
  <View style={{ gap: FOOTER_GAP }}>{children}</View>
);

export const RestoreImportPreviewSteps = ({
  flow,
}: {
  flow: Flow;
  onOpenAccessGuide?: () => void;
}) => {
  const { state } = flow;
  const closeButton = (label = 'Close') => (
    <OutlinedActionButton label={label} onPress={flow.close} />
  );

  switch (state.step) {
    case 'preview': {
      const { tiles, droppedLines } = buildImportPreviewTiles(
        state.preview.plan,
        {
          entries: state.preview.droppedTotal,
          details: state.preview.droppedDetails,
        },
        countBundleContents(state.read.bundle).markedScores,
      );
      const uncheckedLine = describeUncheckedFiles(
        state.preview.uncheckedFileCount,
        flow.isDriveConnected,
      );

      return (
        <BottomSheetSurface
          footer={
            <Footer>
              <OutlinedActionButton
                label="Choose where to add it"
                onPress={() => void flow.chooseDestination()}
                variant="accent"
              />
              {closeButton('Cancel')}
            </Footer>
          }
          isVisible
          onClose={flow.close}
          scrollable
          title={describeBundleLabel(state.read)}
        >
          <SheetText>{`From ${state.read.bundle.author.name}. Nothing is added until you confirm.`}</SheetText>
          <CountTiles tiles={tiles} />
          {state.preview.plan.summary.needsAccessTracks > 0 ? (
            <FeedbackCard
              message="They’ll still be imported; you can ask the owner to share them afterwards."
              title={`${pluralize(state.preview.plan.summary.needsAccessTracks, 'file')} can’t be opened yet.`}
              tone="warning"
            />
          ) : null}
          {uncheckedLine ? <SheetText>{uncheckedLine}</SheetText> : null}
          {droppedLines.map((line) => (
            <SheetText key={line}>{line}</SheetText>
          ))}
          <RecordingChoice
            flow={flow}
            read={state.read}
            restoreRecordings={state.restoreRecordings}
          />
        </BottomSheetSurface>
      );
    }
    case 'destination':
      return (
        <BundleDestinationPickerSheet
          eyebrow={describeBundleDestinationEyebrow(state.read)}
          onAdd={(folderId) => void flow.startImport(folderId)}
          onClose={flow.closeDestination}
          onCreateFolder={flow.createFolder}
          resolveImportFolderName={(folderId) =>
            describeImportFolderName(state.preview, state.library, folderId)
          }
          tree={state.library.tree}
        />
      );
    case 'confirm-replace': {
      const counts = {
        ...countBundleContents(state.read.bundle),
      };
      const copy = describeReplaceConfirmation({
        counts,
        isOwn: state.read.isOwn,
        authorName: state.read.bundle.author.name,
        uploadBytes: state.uploadBytes,
        replacesMarks: state.read.bundle.sheetMusicMarks !== undefined,
      });

      return (
        <BottomSheetSurface
          footer={
            <Footer>
              <OutlinedActionButton
                label={copy.confirmLabel}
                onPress={flow.confirmReplace}
                variant="destructive"
              />
              {closeButton('Cancel')}
            </Footer>
          }
          isVisible
          onClose={flow.close}
          title="Replace your library?"
        >
          <FeedbackCard
            message={copy.contents}
            title={copy.headline}
            tone="error"
          />
          {'fromLine' in copy && copy.fromLine ? (
            <SheetText>{copy.fromLine}</SheetText>
          ) : null}
          <SheetText>{copy.safety}</SheetText>
          <RecordingChoice
            flow={flow}
            read={state.read}
            restoreRecordings={state.restoreRecordings}
          />
        </BottomSheetSurface>
      );
    }
    case 'permission':
      return (
        <BottomSheetSurface
          footer={
            <Footer>
              <OutlinedActionButton
                label="Allow saving to Drive"
                onPress={flow.allowSaving}
                variant="accent"
              />
              {closeButton('Not now')}
            </Footer>
          }
          isVisible
          onClose={flow.close}
          title="Allow saving to Drive"
        >
          <SheetText>
            Replacing first saves a backup of your current library, which needs
            permission to save files in your Drive.
          </SheetText>
        </BottomSheetSurface>
      );
    default:
      return null;
  }
};
