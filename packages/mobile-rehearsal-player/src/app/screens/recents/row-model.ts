import {
  formatTransformLabel,
  getAdjustedDurationMs,
} from '@org/audio-library-models';

import type { AppIconName } from '../../components/app-icon/model';
import { formatDurationLabel } from '../../library/drive/utils/drive-library-metadata';
import {
  getRecentRehearsalLastPlayedLabel,
  type RecentRehearsalItem,
  type RecentRehearsalKind,
} from './history';

/** `active` fills the tile with the accent tint; `outline` draws its edge. */
export type RecentRowTileTone = 'active' | 'outline';

const KIND_ICONS: Record<RecentRehearsalKind, AppIconName> = {
  composite: 'tune-variant',
  loop: 'repeat',
  playlist: 'playlist-music-outline',
  track: 'music-note-outline',
};

const KIND_LABELS: Record<RecentRehearsalKind, string | null> = {
  composite: 'Composite',
  loop: 'Loop',
  playlist: 'Playlist',
  track: null,
};

const RECORDING_LABEL = 'Recording';
const PLAYING_ICON: AppIconName = 'waveform';
const PLAYING_LABEL = 'Playing now';
const META_SEPARATOR = ' · ';

export const getRecentRowPresentation = (options: {
  isPlaying: boolean;
  kind: RecentRehearsalKind;
}): { iconName: AppIconName; tileTone: RecentRowTileTone } => {
  if (options.isPlaying) {
    return { iconName: PLAYING_ICON, tileTone: 'active' };
  }

  return { iconName: KIND_ICONS[options.kind], tileTone: 'outline' };
};

const getTrackDurationLabel = (recentRehearsal: RecentRehearsalItem) => {
  // A composite's source carries the length of its longest stem.
  if (
    recentRehearsal.kind !== 'track' &&
    recentRehearsal.kind !== 'composite'
  ) {
    return undefined;
  }

  const { range, recordingId, source, transform } =
    recentRehearsal.playableItem;
  // A recording of part of a track lasts as long as that part, not the track.
  const playedMs =
    recordingId !== undefined && range.endMs !== null
      ? range.endMs - range.startMs
      : source.durationMs;

  return formatDurationLabel(
    playedMs !== undefined && transform
      ? getAdjustedDurationMs(playedMs, transform.speedMultiplier)
      : playedMs,
  );
};

/** A recording says so, since its title alone looks like any other item. */
const getKindLabel = (recentRehearsal: RecentRehearsalItem) => {
  if (recentRehearsal.kind === 'playlist') {
    return KIND_LABELS.playlist;
  }

  if (recentRehearsal.kind === 'composite') {
    // The item's description is the library badge: `Composite · 4 stems`.
    return recentRehearsal.playableItem.description || KIND_LABELS.composite;
  }

  return recentRehearsal.playableItem.recordingId !== undefined
    ? RECORDING_LABEL
    : KIND_LABELS[recentRehearsal.kind];
};

/** An adjusted track or loop shows its transform in its meta line. */
const getTransformLabel = (recentRehearsal: RecentRehearsalItem) => {
  if (recentRehearsal.kind === 'playlist') {
    return undefined;
  }

  const { transform } = recentRehearsal.playableItem;

  return transform ? formatTransformLabel(transform) : undefined;
};

/**
 * One muted meta line per row (screen 1a): the kind for loops and
 * playlists, when it was last played (or that it is playing now), and a
 * track's duration when known.
 */
type RecentRowMetaOptions = {
  isPlaying: boolean;
  now?: Date;
  recentRehearsal: RecentRehearsalItem;
};

/**
 * The meta line in two pieces, so the row can let the lead truncate while the
 * duration stays whole at phone width (composite-tracks follow-up F.2).
 * `duration` already starts with the separator when there is a lead.
 */
export const getRecentRowMetaParts = (
  options: RecentRowMetaOptions,
): { lead: string; duration: string } => {
  const { recentRehearsal } = options;
  const lead = [
    options.isPlaying ? null : getKindLabel(recentRehearsal),
    getTransformLabel(recentRehearsal),
    options.isPlaying
      ? PLAYING_LABEL
      : getRecentRehearsalLastPlayedLabel(
          recentRehearsal.playedAt,
          options.now,
        ),
  ]
    .filter((part) => Boolean(part))
    .join(META_SEPARATOR);
  const durationLabel = getTrackDurationLabel(recentRehearsal) ?? '';
  const duration =
    durationLabel && lead ? `${META_SEPARATOR}${durationLabel}` : durationLabel;

  return { lead, duration };
};

export const getRecentRowMeta = (options: RecentRowMetaOptions) => {
  const { lead, duration } = getRecentRowMetaParts(options);

  return `${lead}${duration}`;
};

export const getRecentItemCountLabel = (count: number) => {
  return `${count} ${count === 1 ? 'item' : 'items'}`;
};

/**
 * Whether a row is the one playing now. Inside a saved playlist session the
 * playlist's row is playing, not a standalone row for the same item.
 * `activePlaylistId` is null outside a saved playlist session (the transient
 * `Current queue` included), where an item's own row is the one playing.
 */
export const isRecentRowPlaying = (options: {
  activePlayableItemId: string | null;
  activePlaylistId: string | null;
  isPlaybackActive: boolean;
  recentRehearsal: RecentRehearsalItem;
}) => {
  const { recentRehearsal } = options;

  if (!options.isPlaybackActive) {
    return false;
  }

  if (recentRehearsal.kind === 'playlist') {
    return recentRehearsal.id === options.activePlaylistId;
  }

  return (
    options.activePlaylistId === null &&
    recentRehearsal.playableItem.id === options.activePlayableItemId
  );
};

/** Identifies a Recents row; playlist and item ids live in separate spaces. */
export type RecentRowKey = Pick<RecentRehearsalItem, 'id' | 'kind'>;

export const isSameRecentRow = (
  recentRehearsal: RecentRowKey,
  key: RecentRowKey | null,
) => {
  return (
    key !== null &&
    key.kind === recentRehearsal.kind &&
    key.id === recentRehearsal.id
  );
};

/**
 * Recents leaves out what is current in the player (playing or paused): the
 * mini-player already shows it, and it is listed once it is no longer current,
 * for example after the app is reopened. Inside a saved playlist session the
 * playlist is the current item, not its tracks. A row the user resumed from
 * Recents (`resumedRow`) stays listed while it is current: they chose it from
 * this list, so it should not vanish under their finger.
 */
export const excludeCurrentRecents = (
  history: readonly RecentRehearsalItem[],
  current: {
    activePlayableItemId: string | null;
    activePlaylistId: string | null;
    resumedRow?: RecentRowKey | null;
  },
): RecentRehearsalItem[] =>
  history.filter(
    (recentRehearsal) =>
      isSameRecentRow(recentRehearsal, current.resumedRow ?? null) ||
      !isRecentRowPlaying({
        activePlayableItemId: current.activePlayableItemId,
        activePlaylistId: current.activePlaylistId,
        isPlaybackActive: current.activePlayableItemId !== null,
        recentRehearsal,
      }),
  );

/**
 * The resumed row to keep pinned after what is current changed: still the
 * pinned row when it is what plays now, otherwise null so the row follows the
 * usual rule again.
 */
export const keepResumedRowWhileCurrent = (
  resumedRow: RecentRowKey | null,
  history: readonly RecentRehearsalItem[],
  current: {
    activePlayableItemId: string | null;
    activePlaylistId: string | null;
  },
): RecentRowKey | null => {
  const resumed = history.find((item) => isSameRecentRow(item, resumedRow));

  if (!resumed) {
    return null;
  }

  const isCurrent = isRecentRowPlaying({
    ...current,
    isPlaybackActive: current.activePlayableItemId !== null,
    recentRehearsal: resumed,
  });

  return isCurrent ? resumedRow : null;
};
