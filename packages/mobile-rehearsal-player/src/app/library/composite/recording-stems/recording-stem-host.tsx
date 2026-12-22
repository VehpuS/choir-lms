import {
  isCompositeOwnedItem,
  type PlayableItem,
  type Recording,
} from '@org/audio-library-models';
import { useCallback, useState } from 'react';

import { RecordingNoticeDialog } from '../../recording/components/recording-notice-dialog';
import { useRecordingsList } from '../../recording/use-recordings-list';
import {
  getCompositeStore,
  useComposites,
} from '../store/composite-store-instance';
import {
  ADDED_NOTICE_TITLE,
  buildCompositePickerRows,
  buildRecordingPickerRows,
  COMPOSITE_PICKER_TITLE,
  describeAddedStem,
  NO_COMPOSITES_MESSAGE,
  NO_RECORDINGS_MESSAGE,
  RECORDING_PICKER_TITLE,
} from './recording-stem-model';
import {
  closeRecordingStem,
  useRecordingStemRequest,
} from './recording-stem-request';
import { RecordingStemSheet } from './recording-stem-sheet';

type Notice = { title: string; message: string };

/**
 * The `add a recording as a stem` sheets (composite-recording-stems design):
 * picks the recording for a composite, or the composite for a recording, adds
 * the stem and confirms with a short dialog, as the playback sheet has no toast.
 */
export const RecordingStemHost = ({
  activePlayableItem,
}: {
  activePlayableItem: PlayableItem | null;
}) => {
  const request = useRecordingStemRequest();
  const composites = useComposites();
  const [notice, setNotice] = useState<Notice | null>(null);
  const dismissNotice = useCallback(() => setNotice(null), []);

  return (
    <>
      {request ? (
        <RequestSheet
          activePlayableItem={activePlayableItem}
          composites={composites}
          onAdded={setNotice}
          request={request}
        />
      ) : null}
      {notice ? (
        <RecordingNoticeDialog
          message={notice.message}
          onDismiss={dismissNotice}
          title={notice.title}
        />
      ) : null}
    </>
  );
};

const RequestSheet = ({
  activePlayableItem,
  composites,
  onAdded,
  request,
}: {
  activePlayableItem: PlayableItem | null;
  composites: ReturnType<typeof useComposites>;
  onAdded: (notice: Notice) => void;
  request: NonNullable<ReturnType<typeof useRecordingStemRequest>>;
}) => {
  const { recordings } = useRecordingsList();

  const add = async (compositeId: string, recording: Recording) => {
    closeRecordingStem();

    const composite = composites.find(({ id }) => id === compositeId);
    const stemId = await getCompositeStore().addRecordingStem(
      compositeId,
      recording,
    );
    const stem = getCompositeStore()
      .getSnapshot()
      .find(({ id }) => id === compositeId)
      ?.stems.find(({ id }) => id === stemId);

    if (!composite || !stem) {
      return;
    }

    onAdded({
      title: ADDED_NOTICE_TITLE,
      message: describeAddedStem({
        stemName: stem.name,
        compositeName: composite.name,
        isPlaying:
          activePlayableItem !== null &&
          isCompositeOwnedItem(activePlayableItem) &&
          activePlayableItem.sourceId === compositeId,
      }),
    });
  };

  if (request.kind === 'pick-recording') {
    const composite = composites.find(({ id }) => id === request.compositeId);

    if (!composite) {
      return null;
    }

    return (
      <RecordingStemSheet
        emptyMessage={NO_RECORDINGS_MESSAGE}
        onCancel={closeRecordingStem}
        onChoose={(recordingId) => {
          const recording = recordings?.find(({ id }) => id === recordingId);

          if (recording) {
            void add(composite.id, recording);
          }
        }}
        rows={
          recordings ? buildRecordingPickerRows(composite, recordings) : null
        }
        title={RECORDING_PICKER_TITLE}
      />
    );
  }

  const recording = recordings?.find(({ id }) => id === request.recordingId);

  if (recordings && !recording) {
    return null;
  }

  return (
    <RecordingStemSheet
      emptyMessage={NO_COMPOSITES_MESSAGE}
      onCancel={closeRecordingStem}
      onChoose={(compositeId) => {
        if (recording) {
          void add(compositeId, recording);
        }
      }}
      rows={recording ? buildCompositePickerRows(composites, recording) : null}
      title={COMPOSITE_PICKER_TITLE}
    />
  );
};
