import type { SheetMusicMark } from '@org/audio-library-models';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type {
  CommentRow,
  CommentedScore,
} from '../marks/comments/comment-rows-model';
import type { CopyOpener } from './copy-types';
import { MarkedCopySheet } from './marked-copy-sheet';

/**
 * `Save a copy with marks` for what the viewer shows. `open` is undefined until
 * the document is drawn and its marks were read, and where no copy can be made.
 * `onCopyOpener` takes the document's pages from the viewer's surface.
 */
export const useMarkedCopyControl = (options: {
  comments: readonly CommentRow[];
  isReady: boolean;
  marks: readonly SheetMusicMark[];
  onClosed: () => void;
  /** Null for a PDF. */
  score: CommentedScore | null;
  /** Opens the sheet as soon as it can, for the library's own row. */
  startsOpen: boolean;
  title: string;
}): {
  onCopyOpener: (opener: CopyOpener | undefined) => void;
  open: (() => void) | undefined;
  sheet: ReactNode;
} => {
  const { comments, isReady, marks, onClosed, score, startsOpen, title } =
    options;
  const [isOpen, setIsOpen] = useState(startsOpen);
  const [opener, setOpener] = useState<CopyOpener>();
  const isAvailable = isReady && opener !== undefined;
  const wasAvailable = useRef(false);

  // The sheet belongs to one document; it closes when the document goes.
  useEffect(() => {
    if (isAvailable) {
      wasAvailable.current = true;
    } else if (wasAvailable.current) {
      setIsOpen(false);
    }
  }, [isAvailable]);

  // `opener` is a function, so it is wrapped to keep it from being read as an updater.
  const onCopyOpener = useCallback(
    (next: CopyOpener | undefined) => setOpener(() => next),
    [],
  );

  return {
    onCopyOpener,
    open: isAvailable ? () => setIsOpen(true) : undefined,
    sheet:
      isOpen && isAvailable ? (
        <MarkedCopySheet
          comments={comments}
          marks={marks}
          onClose={() => {
            setIsOpen(false);
            onClosed();
          }}
          open={opener}
          score={score}
          title={title}
        />
      ) : null,
  };
};
