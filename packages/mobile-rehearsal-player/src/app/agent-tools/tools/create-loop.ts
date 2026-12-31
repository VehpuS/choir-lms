import { buildNamedLoop } from '../../library/loops/utils/saved-loop-view-model';
import { LOCAL_REHEARSAL_LIBRARY_OWNER_ID } from '../../library/storage/local-library-storage';
import {
  AgentToolError,
  requireSecondsAsMs,
  requireText,
  type AgentTool,
} from './agent-tool';
import { agentItemRefs } from './item-refs';
import { listSearchableItems, normalizeName } from './library-items';
import {
  checkWithinLength,
  describeUnchecked,
  resolveOwner,
} from './resolve-owner';
import { SAVE_TIMEOUT_MS, waitUntil } from './wait-until';

// Two loops made in the same millisecond would share the usual id.
let createdCount = 0;

const createLoopId = (sourceId: string, createdAt: string) => {
  createdCount += 1;

  return `loop:${sourceId}:${createdAt}:agent-${createdCount}`;
};

export const createLoopTool: AgentTool = {
  name: 'create_loop',
  description:
    'Saves a named loop: a part of a track or composite to practise, from a start to an end time. It does not play it.',
  inputSchema: {
    type: 'object',
    properties: {
      item: {
        type: 'string',
        description: 'The track or composite: its ref, or its exact name.',
      },
      name: { type: 'string' },
      startSeconds: {
        type: 'number',
        minimum: 0,
        description: 'From the start of the track, at its original speed.',
      },
      endSeconds: { type: 'number', minimum: 0 },
    },
    required: ['item', 'name', 'startSeconds', 'endSeconds'],
  },
  permission: 'add',
  readOnly: false,
  prepare: (input) => {
    const wanted = requireText(input, 'item');
    const name = requireText(input, 'name');
    const startMs = requireSecondsAsMs(input, 'startSeconds');
    const endMs = requireSecondsAsMs(input, 'endSeconds');

    if (endMs <= startMs) {
      throw new AgentToolError('"endSeconds" must be after "startSeconds".');
    }

    return async (context, readContext) => {
      const { library } = context;
      const owner = await resolveOwner(context, wanted);

      checkWithinLength(owner, endMs);

      const same = library.loops.find(
        (loop) =>
          loop.sourceId === owner.id &&
          loop.startMs === startMs &&
          loop.endMs === endMs &&
          normalizeName(loop.name) === normalizeName(name),
      );

      if (same) {
        throw new AgentToolError(
          `"${owner.item.name}" already has this loop: ${agentItemRefs.refFor('loop', same.id)}. Nothing was done.`,
        );
      }

      const { issue, loop } = buildNamedLoop({
        createId: createLoopId,
        endMs,
        loopName: name,
        ownerId: LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
        source: owner.source,
        startMs,
      });

      if (!loop) {
        throw new AgentToolError(issue.message);
      }

      if (!(await library.saveLoop(loop))) {
        throw new AgentToolError(
          'Choir LMS could not save the loop. Nothing was added.',
        );
      }

      const ref = agentItemRefs.refFor('loop', loop.id);
      const findCreated = () =>
        listSearchableItems(readContext().library).find(
          ({ item }) => item.ref === ref,
        );

      await waitUntil(() => findCreated() !== undefined, SAVE_TIMEOUT_MS);

      return {
        created: findCreated()?.item ?? { ref, kind: 'loop', name },
        ...describeUnchecked(owner),
      };
    };
  },
};
