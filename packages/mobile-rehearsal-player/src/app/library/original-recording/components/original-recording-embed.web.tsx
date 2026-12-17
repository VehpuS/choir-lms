import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { appTheme } from '../../../utils/theme';
import type { OriginalRecordingEmbedFrame } from '../original-recording-model';

export const CAN_EMBED_ORIGINAL_RECORDING = true;

type DomFrame = {
  allowFullscreen: boolean;
  remove(): void;
  setAttribute(name: string, value: string): void;
  src: string;
  style: { cssText: string };
  title: string;
};

type FrameHost = {
  appendChild(child: unknown): unknown;
  ownerDocument: { createElement(tag: 'iframe'): DomFrame };
};

const FRAME_STYLE = 'display:block;width:100%;height:100%;border:0;';
// The permissions YouTube's and Spotify's embed snippets ask for.
const FRAME_ALLOW =
  'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';

/**
 * The service's official player, unmodified, in an iframe (design Decision 3).
 * YouTube's player needs the page's origin as referrer to play.
 */
export const OriginalRecordingEmbed = ({
  frame,
}: {
  frame: OriginalRecordingEmbedFrame;
}) => {
  const hostRef = useRef<View>(null);

  useEffect(() => {
    const host = hostRef.current as unknown as FrameHost | null;

    if (!host) {
      return;
    }

    const iframe = host.ownerDocument.createElement('iframe');

    iframe.src = frame.url;
    iframe.title = frame.title;
    iframe.allowFullscreen = true;
    iframe.setAttribute('allow', FRAME_ALLOW);
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    iframe.setAttribute('loading', 'lazy');
    iframe.style.cssText = FRAME_STYLE;
    host.appendChild(iframe);

    return () => {
      iframe.remove();
    };
  }, [frame.title, frame.url]);

  return (
    <View
      ref={hostRef}
      style={[
        styles.frame,
        frame.shape.kind === 'aspect'
          ? { aspectRatio: frame.shape.ratio }
          : { height: frame.shape.px },
      ]}
      testID="original-recording-embed"
    />
  );
};

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: appTheme.radius.md,
    backgroundColor: appTheme.colors.surface,
  },
});
