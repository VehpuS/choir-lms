import { useEffect, useRef, useState } from 'react';

import { release, type CopyContent } from './copy-pages';
import { createCopyTools, deliverCopy } from './copy-tools';
import type { CopyCanvas, CopyOpener, CopySource } from './copy-types';
import {
  createMarkedCopy,
  drawCopyPreview,
  type CopyFormat,
} from './create-marked-copy';
import {
  COPY_FAILED,
  PREVIEW_FAILED,
  markedCopyName,
  type MarkedCopyState,
} from './marked-copy-model';

const PREVIEW_WIDTH_PX = 900;

/**
 * Makes the copy for as long as its sheet is open: opens the pages, draws the
 * preview, and hands the finished file on. Closing it stops the work.
 */
export const useMarkedCopy = (options: {
  content: Omit<CopyContent, 'hasComments' | 'source'>;
  onDone: () => void;
  open: CopyOpener;
  title: string;
}) => {
  const { content, onDone, open, title } = options;
  const [tools] = useState(createCopyTools);
  const [format, setFormat] = useState<CopyFormat>('pdf');
  const [hasComments, setHasComments] = useState(true);
  const [source, setSource] = useState<CopySource>();
  const [preview, setPreview] = useState<readonly CopyCanvas[]>([]);
  const [state, setState] = useState<MarkedCopyState>({ kind: 'opening' });
  const work = useRef({ aborted: false });

  useEffect(() => {
    let isClosed = false;
    let opened: CopySource | null | undefined;

    const start = async () => {
      // The sheet shows before a long score is laid out, which holds the page.
      await tools?.rest();

      if (isClosed) {
        return;
      }

      opened = tools ? await open() : null;

      if (isClosed) {
        opened?.dispose();
      } else if (opened) {
        setSource(opened);
        setState({ kind: 'choosing' });
      } else {
        setState({ kind: 'unavailable' });
      }
    };

    void start();

    return () => {
      isClosed = true;
      work.current.aborted = true;
      opened?.dispose();
    };
    // The pages are opened once, as they are when the sheet opens.
  }, []);

  useEffect(() => {
    if (!source || !tools) {
      return undefined;
    }

    let isStale = false;

    drawCopyPreview({
      content: { ...content, hasComments, source },
      format,
      tools,
      width: PREVIEW_WIDTH_PX,
    }).then(
      (pages) => {
        if (isStale) {
          pages.forEach(release);
        } else {
          setPreview(pages);
        }
      },
      (error) => {
        console.error('Could not draw the preview', error);

        if (!isStale) {
          setState({ kind: 'choosing', problem: PREVIEW_FAILED });
        }
      },
    );

    return () => {
      isStale = true;
    };
    // The marks can't change under the sheet.
  }, [format, hasComments, source, tools]);

  const deliver = async (blob: Blob) => {
    try {
      const delivery = await deliverCopy(markedCopyName(title, format), blob);

      if (delivery === 'done') {
        onDone();
      } else {
        setState({ blob, kind: 'made' });
      }
    } catch (error) {
      console.error('Could not save the copy', error);
      setState({ kind: 'choosing', problem: COPY_FAILED });
    }
  };

  const make = async () => {
    if (!source || !tools) {
      return;
    }

    const signal = { aborted: false };

    work.current = signal;
    setState({
      done: 0,
      kind: 'making',
      total: format === 'pdf' ? source.pageCount : 1,
    });

    const result = await createMarkedCopy({
      content: { ...content, hasComments, source },
      format,
      onProgress: (done, total) => {
        if (!signal.aborted) {
          setState({ done, kind: 'making', total });
        }
      },
      signal,
      tools,
    });

    if (signal.aborted) {
      return;
    }

    if (result.status === 'made') {
      await deliver(result.blob);
    } else {
      setState({ kind: 'choosing', problem: COPY_FAILED });
    }
  };

  return {
    format,
    hasComments,
    preview,
    /** Makes the file, or shares the one that is ready. */
    save: () => void (state.kind === 'made' ? deliver(state.blob) : make()),
    /** Another choice is another file, so one that was ready is let go. */
    setFormat: (next: CopyFormat) => {
      setFormat(next);
      setState({ kind: 'choosing' });
    },
    setHasComments: (next: boolean) => {
      setHasComments(next);
      setState({ kind: 'choosing' });
    },
    state,
    /** Leaves the sheet open, ready for another try. */
    stop: () => {
      work.current.aborted = true;
      setState({ kind: 'choosing' });
    },
  };
};
