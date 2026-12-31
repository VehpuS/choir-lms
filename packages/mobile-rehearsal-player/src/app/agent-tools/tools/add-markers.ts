import {
  MAX_MARKER_NAME_LENGTH,
  MAX_TRACK_MARKERS,
  type TrackMarker,
} from '@org/audio-library-models';

import {
  AgentToolError,
  readText,
  requireList,
  requireSecondsAsMs,
  requireText,
  type AgentTool,
} from './agent-tool';
import { toSeconds } from './library-items';
import {
  checkWithinLength,
  describeUnchecked,
  resolveOwner,
} from './resolve-owner';
import { SAVE_TIMEOUT_MS, waitUntil } from './wait-until';

type MarkerDraft = { name: string | undefined; positionMs: number };

const readMarker = (value: unknown): MarkerDraft => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new AgentToolError(
      'Every entry in "markers" must have "atSeconds", and may have a "name".',
    );
  }

  const input = value as Record<string, unknown>;
  const name = readText(input, 'name');

  if (name && name.length > MAX_MARKER_NAME_LENGTH) {
    throw new AgentToolError(
      `The marker name "${name}" is longer than ${MAX_MARKER_NAME_LENGTH} characters.`,
    );
  }

  return { name, positionMs: requireSecondsAsMs(input, 'atSeconds') };
};

const describeMarker = ({ name, positionMs }: TrackMarker) => ({
  name,
  atSeconds: toSeconds(positionMs),
});

export const addMarkersTool: AgentTool = {
  name: 'add_markers',
  description:
    'Adds named markers, such as rehearsal letters or bar numbers, at times in a track or composite. The user can jump to them while it plays.',
  inputSchema: {
    type: 'object',
    properties: {
      item: {
        type: 'string',
        description: 'The track or composite: its ref, or its exact name.',
      },
      markers: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              maxLength: MAX_MARKER_NAME_LENGTH,
              description: 'Numbered by the app when left out.',
            },
            atSeconds: {
              type: 'number',
              minimum: 0,
              description:
                'From the start of the track, at its original speed.',
            },
          },
          required: ['atSeconds'],
        },
      },
    },
    required: ['item', 'markers'],
  },
  permission: 'add',
  readOnly: false,
  prepare: (input) => {
    const wanted = requireText(input, 'item');
    const drafts = requireList(input, 'markers').map(readMarker);

    return async (context, readContext) => {
      const { library } = context;
      const owner = await resolveOwner(context, wanted);
      // An adjusted copy of a track shares the markers of the original.
      const existing = context.library.markersFor(owner.source);

      drafts.forEach(({ positionMs }) => {
        checkWithinLength(owner, positionMs);
      });

      if (existing.length + drafts.length > MAX_TRACK_MARKERS) {
        throw new AgentToolError(
          `"${owner.item.name}" has ${existing.length} markers, and ${MAX_TRACK_MARKERS} is the most it can have. Nothing was done.`,
        );
      }

      const added: TrackMarker[] = [];

      for (const draft of drafts) {
        const { marker, status } = await library.addMarker(owner.source, draft);

        if (status !== 'ok' || !marker) {
          throw new AgentToolError(
            added.length === 0
              ? 'Choir LMS could not save the markers. Nothing was added.'
              : `Choir LMS saved only the first ${added.length} of ${drafts.length} markers.`,
          );
        }

        added.push(marker);
      }

      await waitUntil(() => {
        const shown = readContext().library.markersFor(owner.source);

        return added.every(({ id }) => shown.some((known) => known.id === id));
      }, SAVE_TIMEOUT_MS);

      return {
        added: added.map(describeMarker),
        on: owner.item,
        ...describeUnchecked(owner),
      };
    };
  },
};
