import { StyleSheet, Text, View } from 'react-native';
import type { Icon } from 'phosphor-react-native';
// Per-icon imports keep Metro from bundling all ~1,500 Phosphor glyphs, since
// Metro does not tree-shake the package's barrel export.
import { ArrowsInIcon } from 'phosphor-react-native/src/icons/ArrowsIn';
import { ArrowsOutIcon } from 'phosphor-react-native/src/icons/ArrowsOut';
import { ArrowCircleDownIcon } from 'phosphor-react-native/src/icons/ArrowCircleDown';
import { ArrowClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowClockwise';
import { ArrowCounterClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowCounterClockwise';
import { ArrowLineDownIcon } from 'phosphor-react-native/src/icons/ArrowLineDown';
import { ArrowLineUpIcon } from 'phosphor-react-native/src/icons/ArrowLineUp';
import { ArrowSquareOutIcon } from 'phosphor-react-native/src/icons/ArrowSquareOut';
import { ArrowsClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowsClockwise';
import { ArrowsLeftRightIcon } from 'phosphor-react-native/src/icons/ArrowsLeftRight';
import { ArrowsVerticalIcon } from 'phosphor-react-native/src/icons/ArrowsVertical';
import { BookOpenIcon } from 'phosphor-react-native/src/icons/BookOpen';
import { CaretDownIcon } from 'phosphor-react-native/src/icons/CaretDown';
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { CaretUpIcon } from 'phosphor-react-native/src/icons/CaretUp';
import { CheckIcon } from 'phosphor-react-native/src/icons/Check';
import { CheckCircleIcon } from 'phosphor-react-native/src/icons/CheckCircle';
import { CircleIcon } from 'phosphor-react-native/src/icons/Circle';
import { CloudSlashIcon } from 'phosphor-react-native/src/icons/CloudSlash';
import { ClockCountdownIcon } from 'phosphor-react-native/src/icons/ClockCountdown';
import { ClockCounterClockwiseIcon } from 'phosphor-react-native/src/icons/ClockCounterClockwise';
import { ColumnsIcon } from 'phosphor-react-native/src/icons/Columns';
import { CopyIcon } from 'phosphor-react-native/src/icons/Copy';
import { DotsSixVerticalIcon } from 'phosphor-react-native/src/icons/DotsSixVertical';
import { DotsThreeVerticalIcon } from 'phosphor-react-native/src/icons/DotsThreeVertical';
import { FileIcon } from 'phosphor-react-native/src/icons/File';
import { FlagIcon } from 'phosphor-react-native/src/icons/Flag';
import { FloppyDiskIcon } from 'phosphor-react-native/src/icons/FloppyDisk';
import { FolderIcon } from 'phosphor-react-native/src/icons/Folder';
import { FolderPlusIcon } from 'phosphor-react-native/src/icons/FolderPlus';
import { InfoIcon } from 'phosphor-react-native/src/icons/Info';
import { ListChecksIcon } from 'phosphor-react-native/src/icons/ListChecks';
import { ListDashesIcon } from 'phosphor-react-native/src/icons/ListDashes';
import { ListNumbersIcon } from 'phosphor-react-native/src/icons/ListNumbers';
import { ListPlusIcon } from 'phosphor-react-native/src/icons/ListPlus';
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass';
import { MagnifyingGlassPlusIcon } from 'phosphor-react-native/src/icons/MagnifyingGlassPlus';
import { MinusIcon } from 'phosphor-react-native/src/icons/Minus';
import { MinusCircleIcon } from 'phosphor-react-native/src/icons/MinusCircle';
import { MusicNoteIcon } from 'phosphor-react-native/src/icons/MusicNote';
import { MusicNotesIcon } from 'phosphor-react-native/src/icons/MusicNotes';
import { MusicNotesPlusIcon } from 'phosphor-react-native/src/icons/MusicNotesPlus';
import { MusicNotesSimpleIcon } from 'phosphor-react-native/src/icons/MusicNotesSimple';
import { PauseIcon } from 'phosphor-react-native/src/icons/Pause';
import { PencilSimpleIcon } from 'phosphor-react-native/src/icons/PencilSimple';
import { MicrophoneIcon } from 'phosphor-react-native/src/icons/Microphone';
import { MonitorPlayIcon } from 'phosphor-react-native/src/icons/MonitorPlay';
import { PianoKeysIcon } from 'phosphor-react-native/src/icons/PianoKeys';
import { PlayIcon } from 'phosphor-react-native/src/icons/Play';
import { RecordIcon } from 'phosphor-react-native/src/icons/Record';
import { StopIcon } from 'phosphor-react-native/src/icons/Stop';
import { PlayCircleIcon } from 'phosphor-react-native/src/icons/PlayCircle';
import { PlaylistIcon } from 'phosphor-react-native/src/icons/Playlist';
import { PlusIcon } from 'phosphor-react-native/src/icons/Plus';
import { QueueIcon } from 'phosphor-react-native/src/icons/Queue';
import { RepeatIcon } from 'phosphor-react-native/src/icons/Repeat';
import { RepeatOnceIcon } from 'phosphor-react-native/src/icons/RepeatOnce';
import { WarningIcon } from 'phosphor-react-native/src/icons/Warning';
import { RowsIcon } from 'phosphor-react-native/src/icons/Rows';
import { ShuffleIcon } from 'phosphor-react-native/src/icons/Shuffle';
import { ShapesIcon } from 'phosphor-react-native/src/icons/Shapes';
import { SkipBackIcon } from 'phosphor-react-native/src/icons/SkipBack';
import { SkipForwardIcon } from 'phosphor-react-native/src/icons/SkipForward';
import { SlidersHorizontalIcon } from 'phosphor-react-native/src/icons/SlidersHorizontal';
import { SortAscendingIcon } from 'phosphor-react-native/src/icons/SortAscending';
import { SortDescendingIcon } from 'phosphor-react-native/src/icons/SortDescending';
import { SpeakerHighIcon } from 'phosphor-react-native/src/icons/SpeakerHigh';
import { SpeakerLowIcon } from 'phosphor-react-native/src/icons/SpeakerLow';
import { SpeakerXIcon } from 'phosphor-react-native/src/icons/SpeakerX';
import { TagIcon } from 'phosphor-react-native/src/icons/Tag';
import { TextAlignLeftIcon } from 'phosphor-react-native/src/icons/TextAlignLeft';
import { TrashIcon } from 'phosphor-react-native/src/icons/Trash';
import { ToolboxIcon } from 'phosphor-react-native/src/icons/Toolbox';
import { UserCircleIcon } from 'phosphor-react-native/src/icons/UserCircle';
import { WaveformIcon } from 'phosphor-react-native/src/icons/Waveform';
import { ArrowUUpLeftIcon } from 'phosphor-react-native/src/icons/ArrowUUpLeft';
import { ArrowUUpRightIcon } from 'phosphor-react-native/src/icons/ArrowUUpRight';
import { ChatCircleTextIcon } from 'phosphor-react-native/src/icons/ChatCircleText';
import { CursorIcon } from 'phosphor-react-native/src/icons/Cursor';
import { EraserIcon } from 'phosphor-react-native/src/icons/Eraser';
import { EyeSlashIcon } from 'phosphor-react-native/src/icons/EyeSlash';
import { EyeIcon } from 'phosphor-react-native/src/icons/Eye';
import { HighlighterIcon } from 'phosphor-react-native/src/icons/Highlighter';
import { PencilLineIcon } from 'phosphor-react-native/src/icons/PencilLine';
import { TextTIcon } from 'phosphor-react-native/src/icons/TextT';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import { XCircleIcon } from 'phosphor-react-native/src/icons/XCircle';

import {
  resolveAppIconGlyph,
  resolveSkipSecondsLabelSize,
  type AppIconName,
  type PhosphorGlyph,
} from './model';

export type { AppIconName } from './model';

const PHOSPHOR_COMPONENTS: Record<PhosphorGlyph, Icon> = {
  ArrowCircleDown: ArrowCircleDownIcon,
  ArrowClockwise: ArrowClockwiseIcon,
  ArrowCounterClockwise: ArrowCounterClockwiseIcon,
  ArrowLineDown: ArrowLineDownIcon,
  ArrowLineUp: ArrowLineUpIcon,
  ArrowSquareOut: ArrowSquareOutIcon,
  ArrowsClockwise: ArrowsClockwiseIcon,
  ArrowsIn: ArrowsInIcon,
  ArrowsLeftRight: ArrowsLeftRightIcon,
  ArrowsOut: ArrowsOutIcon,
  ArrowsVertical: ArrowsVerticalIcon,
  BookOpen: BookOpenIcon,
  CaretDown: CaretDownIcon,
  CaretLeft: CaretLeftIcon,
  CaretRight: CaretRightIcon,
  CaretUp: CaretUpIcon,
  Check: CheckIcon,
  CheckCircle: CheckCircleIcon,
  Circle: CircleIcon,
  CloudSlash: CloudSlashIcon,
  ClockCountdown: ClockCountdownIcon,
  ClockCounterClockwise: ClockCounterClockwiseIcon,
  Columns: ColumnsIcon,
  Copy: CopyIcon,
  DotsSixVertical: DotsSixVerticalIcon,
  DotsThreeVertical: DotsThreeVerticalIcon,
  File: FileIcon,
  Flag: FlagIcon,
  FloppyDisk: FloppyDiskIcon,
  Folder: FolderIcon,
  FolderPlus: FolderPlusIcon,
  Info: InfoIcon,
  ListChecks: ListChecksIcon,
  ListDashes: ListDashesIcon,
  ListNumbers: ListNumbersIcon,
  ListPlus: ListPlusIcon,
  MagnifyingGlass: MagnifyingGlassIcon,
  MagnifyingGlassPlus: MagnifyingGlassPlusIcon,
  Minus: MinusIcon,
  MinusCircle: MinusCircleIcon,
  MusicNote: MusicNoteIcon,
  MusicNotes: MusicNotesIcon,
  MusicNotesPlus: MusicNotesPlusIcon,
  MusicNotesSimple: MusicNotesSimpleIcon,
  Pause: PauseIcon,
  PencilSimple: PencilSimpleIcon,
  Microphone: MicrophoneIcon,
  MonitorPlay: MonitorPlayIcon,
  Record: RecordIcon,
  Stop: StopIcon,
  PianoKeys: PianoKeysIcon,
  Play: PlayIcon,
  PlayCircle: PlayCircleIcon,
  Playlist: PlaylistIcon,
  Plus: PlusIcon,
  Queue: QueueIcon,
  Repeat: RepeatIcon,
  RepeatOnce: RepeatOnceIcon,
  Rows: RowsIcon,
  Shuffle: ShuffleIcon,
  Shapes: ShapesIcon,
  SkipBack: SkipBackIcon,
  SkipForward: SkipForwardIcon,
  SlidersHorizontal: SlidersHorizontalIcon,
  SortAscending: SortAscendingIcon,
  SortDescending: SortDescendingIcon,
  SpeakerHigh: SpeakerHighIcon,
  SpeakerLow: SpeakerLowIcon,
  SpeakerX: SpeakerXIcon,
  Tag: TagIcon,
  TextAlignLeft: TextAlignLeftIcon,
  Trash: TrashIcon,
  Toolbox: ToolboxIcon,
  UserCircle: UserCircleIcon,
  Warning: WarningIcon,
  Waveform: WaveformIcon,
  X: XIcon,
  XCircle: XCircleIcon,
  ArrowUUpLeft: ArrowUUpLeftIcon,
  ArrowUUpRight: ArrowUUpRightIcon,
  ChatCircleText: ChatCircleTextIcon,
  Cursor: CursorIcon,
  Eraser: EraserIcon,
  EyeSlash: EyeSlashIcon,
  Eye: EyeIcon,
  Highlighter: HighlighterIcon,
  PencilLine: PencilLineIcon,
  TextT: TextTIcon,
};

export type AppIconProps = {
  color: string;
  name: AppIconName;
  size: number;
};

export const AppIcon = ({ color, name, size }: AppIconProps) => {
  const { glyph, skipSeconds, weight } = resolveAppIconGlyph(name);
  const PhosphorIcon = PHOSPHOR_COMPONENTS[glyph];
  const icon = <PhosphorIcon color={color} size={size} weight={weight} />;

  if (skipSeconds === undefined) {
    return icon;
  }

  return (
    <View style={{ width: size, height: size }}>
      {icon}
      <View pointerEvents="none" style={styles.skipSecondsOverlay}>
        <Text
          allowFontScaling={false}
          style={[
            styles.skipSecondsLabel,
            { color, fontSize: resolveSkipSecondsLabelSize(size) },
          ]}
        >
          {skipSeconds}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  skipSecondsOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipSecondsLabel: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
