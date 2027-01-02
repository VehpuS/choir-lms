import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { darkScrollbarStyle } from '../../../components/dark-scrollbar';
import { appTheme } from '../../../utils/theme';

import { BottomSheetSurface } from '../../components/bottom-sheet-surface';
import {
  MenuGroup,
  MenuRow,
} from '../../components/options-menu-sheet/menu-group';
import { CommentRows } from '../marks/comments/comment-rows';
import type { CommentRow } from '../marks/comments/comment-rows-model';
import type { PdfThumbnailTask } from '../renderers/sheet-music-renderer';
import { GoToPageHeader } from './go-to-page-header';
import { markedPages, type GoToPageLayout } from './go-to-page-model';
import { ThumbnailGrid } from './thumbnail-grid';
import {
  createThumbnailQueue,
  type ThumbnailCanvas,
  type ThumbnailQueue,
} from './thumbnail-queue';

export const GO_TO_PAGE_TITLE = 'Go to page';

type GoToPageSheetProps = {
  comments: readonly CommentRow[];
  /** The first page in view (0-based). */
  currentPage: number;
  /** Draws a page into a canvas; absent where nothing can draw pages (native). */
  drawThumbnail?: (
    index: number,
    canvas: ThumbnailCanvas,
    cssWidth: number,
  ) => PdfThumbnailTask;
  /** The last page in view when several show at once (a wide strip). */
  lastPageInView?: number;
  layout: GoToPageLayout;
  onClose: () => void;
  /** Called with a comment to go to; the caller closes the sheet. */
  onComment: (row: CommentRow) => void;
  /** Called with the chosen 0-based page; the caller closes the sheet. */
  onGo: (page: number) => void;
  pageCount: number;
};

/**
 * `Go to page`: a page number field, the comments on the pages, and a grid of
 * page thumbnails. Choosing a page calls `onGo`, a comment `onComment`. Thumbnails are drawn one at a time and every one is
 * released when the sheet closes.
 */
export const GoToPageSheet = ({
  comments,
  currentPage,
  drawThumbnail,
  lastPageInView,
  layout,
  onClose,
  onComment,
  onGo,
  pageCount,
}: GoToPageSheetProps) => {
  const [queue, setQueue] = useState<ThumbnailQueue>();

  useEffect(() => {
    if (!drawThumbnail) {
      return;
    }

    const created = createThumbnailQueue({ draw: drawThumbnail });

    setQueue(created);

    return () => {
      created.release();
      setQueue(undefined);
    };
  }, [drawThumbnail]);

  return (
    <BottomSheetSurface
      footer={
        <MenuGroup>
          <MenuRow label="Done" onPress={onClose} tone="cancel" />
        </MenuGroup>
      }
      isVisible={true}
      onClose={onClose}
      title={GO_TO_PAGE_TITLE}
    >
      <GoToPageHeader
        currentPage={currentPage}
        onGo={onGo}
        pageCount={pageCount}
      />
      {comments.length > 0 ? (
        <View style={styles.comments}>
          <Text style={styles.title}>Comments</Text>
          <ScrollView style={[darkScrollbarStyle, styles.list]}>
            <CommentRows onChoose={onComment} rows={comments} />
          </ScrollView>
        </View>
      ) : null}
      <ThumbnailGrid
        currentPage={currentPage}
        marked={markedPages(layout, currentPage, pageCount, lastPageInView)}
        onChoose={onGo}
        pageCount={pageCount}
        queue={queue}
      />
    </BottomSheetSurface>
  );
};

// About three comments; the pages under them stay in view.
const COMMENTS_MAX_HEIGHT = 190;

const styles = StyleSheet.create({
  comments: {
    flexShrink: 1,
  },
  list: {
    maxHeight: COMMENTS_MAX_HEIGHT,
  },
  title: {
    ...appTheme.type.rowMeta,
    color: appTheme.colors.textMuted,
    textTransform: 'uppercase',
  },
});
