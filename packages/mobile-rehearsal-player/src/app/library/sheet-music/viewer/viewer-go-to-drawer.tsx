import { GoToDrawer } from './go-to';
import type { CommentRow } from '../marks/comments/comment-rows-model';
import type { useGoTo } from './go-to/use-go-to';
import type { ScoreInfo } from './sheet-music-surface-types';

type ViewerGoToDrawerProps = {
  comments: readonly CommentRow[];
  goTo: ReturnType<typeof useGoTo>;
  /** The drawn score, or null for a PDF or before it is drawn. */
  info: ScoreInfo | null;
  onComment: (row: CommentRow) => void;
};

/** The `Go to` drawer, open only while the score has bars to go to. */
export const ViewerGoToDrawer = ({
  comments,
  goTo,
  info,
  onComment,
}: ViewerGoToDrawerProps) => {
  if (!goTo.isOpen || info === null || info.bars.barCount === 0) {
    return null;
  }

  return (
    <GoToDrawer
      bars={info.bars}
      comments={comments}
      onClose={goTo.close}
      onComment={(row) => {
        goTo.close();
        onComment(row);
      }}
      onJump={goTo.jumpTo}
      visibleParts={info.resolved.visible}
    />
  );
};
