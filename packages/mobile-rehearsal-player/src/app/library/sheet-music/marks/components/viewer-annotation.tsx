import type { ViewerAnnotation } from '../../viewer/viewer-layout';
import type { MarksSession } from '../session/use-marks-session';
import {
  MarksHeaderControls,
  MarksRail,
  MarksToolRow,
  type MarksPlayback,
} from './marks-controls';
import { MarksStyleBar } from './marks-style-bar';

/** What the viewer shows around the score while annotating; nothing otherwise. */
export const buildViewerAnnotation = ({
  isCompact,
  playback,
  session,
}: {
  isCompact: boolean;
  playback: MarksPlayback | undefined;
  session: MarksSession;
}): ViewerAnnotation | undefined =>
  session.isAnnotating
    ? {
        header: <MarksHeaderControls playback={playback} session={session} />,
        rail: <MarksRail playback={playback} session={session} />,
        styleBar: <MarksStyleBar isCompact={isCompact} session={session} />,
        tools: <MarksToolRow session={session} />,
      }
    : undefined;
