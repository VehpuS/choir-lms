import { chunk } from 'es-toolkit';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { AppIconName } from '../../../../components/app-icon';
import { CompactPlaybackAction } from '../../../../components/compact-playback-action';
import { OutlinedActionButton } from '../../../../components/outlined-action-button';
import { SurfaceIconButton } from '../../../../components/surface-icon-button';
import { appTheme } from '../../../../utils/theme';
import { MARKS_TOOLS, type MarksTool } from '../marks-tools';
import type { MarksSession } from '../session/use-marks-session';

import { MARKS_BAR_MAX_WIDTH } from './marks-style-bar';

export type MarksPlayback = {
  isDisabled: boolean;
  isPlaying: boolean;
  onToggle: () => void;
};

const TOOL_BUTTONS: Record<MarksTool, { icon: AppIconName; label: string }> = {
  comment: { icon: 'comment-text', label: 'Comment' },
  eraser: { icon: 'eraser', label: 'Eraser' },
  highlight: { icon: 'highlighter', label: 'Highlighter' },
  pen: { icon: 'pencil-line', label: 'Pen' },
  select: { icon: 'cursor', label: 'Select' },
  shape: { icon: 'shapes', label: 'Lines and symbols' },
  text: { icon: 'text-tool', label: 'Text' },
};

const ToolButton = ({
  session,
  tool,
}: {
  session: MarksSession;
  tool: MarksTool;
}) => {
  const isChosen = session.tool === tool;

  return (
    <SurfaceIconButton
      accessibilityLabel={TOOL_BUTTONS[tool].label}
      icon={TOOL_BUTTONS[tool].icon}
      onPress={() => session.chooseTool(tool)}
      selected={isChosen}
      style={isChosen ? styles.toolOn : undefined}
    />
  );
};

const UndoButton = ({ session }: { session: MarksSession }) => (
  <SurfaceIconButton
    accessibilityLabel="Undo"
    disabled={!session.canUndo}
    icon="undo"
    onPress={session.undo}
  />
);

const RedoButton = ({ session }: { session: MarksSession }) => (
  <SurfaceIconButton
    accessibilityLabel="Redo"
    disabled={!session.canRedo}
    icon="redo"
    onPress={session.redo}
  />
);

const MenuButton = ({ session }: { session: MarksSession }) => (
  <SurfaceIconButton
    accessibilityLabel="More for marks"
    icon="dots-vertical"
    onPress={session.openMenu}
  />
);

const DoneButton = ({ session }: { session: MarksSession }) => (
  <OutlinedActionButton
    label="Done"
    onPress={session.finish}
    variant="accent"
  />
);

const PlayButton = ({ playback }: { playback: MarksPlayback }) => (
  <CompactPlaybackAction
    accessibilityLabel={playback.isPlaying ? 'Pause' : 'Play'}
    disabled={playback.isDisabled}
    iconName={playback.isPlaying ? 'pause' : 'play'}
    onPress={playback.onToggle}
    variant="card"
  />
);

type MarksControlsProps = {
  /** Absent while nothing is loaded to play. */
  playback: MarksPlayback | undefined;
  session: MarksSession;
};

/** Undo, redo, play, the marks menu and `Done`, in place of the header's Close. */
export const MarksHeaderControls = ({
  playback,
  session,
}: MarksControlsProps) => (
  <View style={styles.header}>
    <UndoButton session={session} />
    <RedoButton session={session} />
    {playback ? <PlayButton playback={playback} /> : null}
    <MenuButton session={session} />
    <DoneButton session={session} />
  </View>
);

/**
 * The tools along the bottom, in place of the viewer's toolbar. Seven fill a
 * phone 390 px wide; on a narrower one the row scrolls.
 */
export const MarksToolRow = ({ session }: { session: MarksSession }) => (
  <ScrollView
    contentContainerStyle={styles.tools}
    horizontal
    showsHorizontalScrollIndicator={false}
    style={styles.toolRow}
  >
    <View accessibilityLabel="Tools" role="toolbar" style={styles.toolbar}>
      {MARKS_TOOLS.map((tool) => (
        <ToolButton key={tool} session={session} tool={tool} />
      ))}
    </View>
  </ScrollView>
);

/** All of it in the side rail of a phone on its side, two to a row. */
export const MarksRail = ({ playback, session }: MarksControlsProps) => {
  const buttons = [
    ...MARKS_TOOLS.map((tool) => (
      <ToolButton key={tool} session={session} tool={tool} />
    )),
    <MenuButton key="menu" session={session} />,
    <UndoButton key="undo" session={session} />,
    <RedoButton key="redo" session={session} />,
    ...(playback ? [<PlayButton key="play" playback={playback} />] : []),
  ];

  return (
    <>
      <DoneButton session={session} />
      <View style={styles.rail}>
        {chunk(buttons, 2).map((pair) => (
          <View key={pair[0]?.key} style={styles.pair}>
            {pair}
          </View>
        ))}
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: appTheme.space.xs,
  },
  pair: {
    flexDirection: 'row',
    gap: appTheme.space.xs,
  },
  rail: {
    alignItems: 'center',
    gap: appTheme.space.xs,
  },
  toolOn: {
    borderColor: appTheme.colors.accent,
    backgroundColor: appTheme.colors.surfaceAccent,
  },
  toolbar: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toolRow: {
    alignSelf: 'center',
    flexGrow: 0,
    width: '100%',
    maxWidth: MARKS_BAR_MAX_WIDTH,
  },
  tools: {
    flexGrow: 1,
  },
});
