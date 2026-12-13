import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createPlaybackAudioGraph } from './playback-audio-graph-core.js';

const createFakeContext = () => {
  const calls: string[] = [];
  let gains = 0;
  const destination = { name: 'destination' };
  const context = {
    destination,
    createGain: () => {
      const name = `gain${(gains += 1)}`;
      const gain = {
        name,
        gain: { value: 0 },
        connect: (target: { name: string }) =>
          void calls.push(`${name}->${target.name}`),
      };

      calls.push(`create ${name}`);

      return gain;
    },
    createMediaElementSource: () => {
      calls.push('createMediaElementSource');

      return {
        connect: (target: { name: string }) =>
          void calls.push(`source->${target.name}`),
        disconnect: () => undefined,
      };
    },
  };

  return { calls, context };
};

describe('playback audio graph', () => {
  it('creates one context, on first use', () => {
    const { context } = createFakeContext();
    let created = 0;
    const graph = createPlaybackAudioGraph({
      createAudioContext: () => {
        created += 1;

        return context;
      },
    });

    assert.equal(graph.peekContext(), null);
    assert.equal(graph.getContext(), context);
    assert.equal(graph.getContext(), context);
    assert.equal(graph.peekContext(), context);
    assert.equal(created, 1);
  });

  it('routes an element once: source, dry path, output, destination', () => {
    const { calls, context } = createFakeContext();
    const graph = createPlaybackAudioGraph<typeof context, object>({
      createAudioContext: () => context,
    });
    const element = {};

    assert.equal(graph.routeOf(element), null);

    const route = graph.routeElement(element);

    assert.equal(graph.routeElement(element), route);
    assert.equal(graph.routeOf(element), route);
    assert.deepEqual(calls, [
      'create gain1',
      'create gain2',
      'gain1->destination',
      'gain2->gain1',
      'createMediaElementSource',
      'source->gain2',
    ]);
    assert.equal(route.output.gain.value, 1);
    assert.equal(route.dry.gain.value, 1);
  });

  it('gives a replacement element its own route', () => {
    const { calls, context } = createFakeContext();
    const graph = createPlaybackAudioGraph<typeof context, object>({
      createAudioContext: () => context,
    });

    graph.routeElement({});
    graph.routeElement({});

    assert.equal(
      calls.filter((call) => call === 'createMediaElementSource').length,
      2,
    );
  });
});
