import {
  LEAD_IN_CAPTURE_FRAMES,
  sliceLeadInReference,
  type LeadInCapture,
  type LeadInReference,
} from '@org/audio-mixing';

/**
 * The browser side of the Chromium closed loop: a tap on the element's route
 * that captures the audio after its first sound, and the decoded file around
 * the start point to match the capture against. Ported from spike 1.1. The
 * app's TypeScript config carries no DOM library, so the browser API is
 * described structurally.
 */

/** Anything quieter is taken for the silence before the element's sound. */
const SILENCE_THRESHOLD = 1e-4;
const CAPTURE_TIMEOUT_MS = 3_000;
const PROCESSOR_NAME = 'lead-in-tap';
const PROCESSOR_SOURCE = `
class LeadInTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.armed = false;
    this.capture = null;
    this.port.onmessage = (event) => {
      if (event.data === 'arm') { this.armed = true; }
    };
  }
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) { return true; }
    let from = 0;
    if (this.armed) {
      for (let i = 0; i < channel.length; i += 1) {
        if (Math.abs(channel[i]) > ${SILENCE_THRESHOLD}) {
          this.armed = false;
          this.capture = { frame: currentFrame + i, samples: new Float32Array(${LEAD_IN_CAPTURE_FRAMES}), length: 0 };
          from = i;
          break;
        }
      }
    }
    const capture = this.capture;
    if (capture) {
      const take = Math.min(channel.length - from, capture.samples.length - capture.length);
      capture.samples.set(channel.subarray(from, from + take), capture.length);
      capture.length += take;
      if (capture.length === capture.samples.length) {
        this.port.postMessage({ frame: capture.frame, samples: capture.samples });
        this.capture = null;
      }
    }
    return true;
  }
}
registerProcessor('${PROCESSOR_NAME}', LeadInTap);
`;

type NodeLike = {
  connect: (destination: never) => unknown;
  disconnect: () => unknown;
};

type TapNode = NodeLike & {
  port: {
    onmessage: ((event: { data: LeadInCapture }) => void) | null;
    postMessage: (message: string) => void;
  };
};

export type LeadInTapContext = {
  audioWorklet: { addModule: (url: string) => Promise<void> };
  createGain: () => NodeLike & { gain: { value: number } };
  decodeAudioData: (
    data: ArrayBuffer,
  ) => Promise<{ getChannelData: (channel: number) => Float32Array }>;
  destination: unknown;
  sampleRate: number;
};

type WebScope = {
  AudioWorkletNode?: new (context: never, name: string) => TapNode;
};

const registrations = new WeakMap<LeadInTapContext, Promise<void>>();

const register = (context: LeadInTapContext) => {
  let registration = registrations.get(context);

  if (!registration) {
    const url = URL.createObjectURL(
      new Blob([PROCESSOR_SOURCE], { type: 'text/javascript' } as never),
    );

    registration = context.audioWorklet
      .addModule(url)
      .finally(() => URL.revokeObjectURL(url));
    registrations.set(context, registration);
    // A failed registration may be retried on the next lead-in.
    registration.catch(() => registrations.delete(context));
  }

  return registration;
};

export type LeadInTap = {
  /** The audio after the element's next first sound, or null on a timeout. */
  capture: () => Promise<LeadInCapture | null>;
  dispose: () => void;
};

/**
 * A tap on `source` (the element's route), pulled through a silent gain so it
 * runs without being heard. Null where AudioWorklet is missing.
 */
export const createLeadInTap = async (
  context: LeadInTapContext,
  source: NodeLike,
): Promise<LeadInTap | null> => {
  const Worklet = (globalThis as unknown as WebScope).AudioWorkletNode;

  if (!Worklet) {
    return null;
  }

  await register(context);

  const tap = new Worklet(context as never, PROCESSOR_NAME);
  const silent = context.createGain();

  silent.gain.value = 0;
  source.connect(tap as never);
  tap.connect(silent as never);
  silent.connect(context.destination as never);

  return {
    capture: () =>
      new Promise((resolve) => {
        const timeout = setTimeout(() => {
          tap.port.onmessage = null;
          resolve(null);
        }, CAPTURE_TIMEOUT_MS);

        tap.port.onmessage = (event) => {
          clearTimeout(timeout);
          tap.port.onmessage = null;
          resolve(event.data);
        };
        tap.port.postMessage('arm');
      }),
    dispose: () => {
      tap.port.onmessage = null;
      tap.disconnect();
      silent.disconnect();
    },
  };
};

let cachedReference: {
  src: string;
  startSeconds: number;
  reference: Promise<LeadInReference>;
} | null = null;

/**
 * The decoded file around the start point, on the timeline the waveform and
 * the start point use. The last one is kept, since an item is usually played
 * from the same start point again.
 */
export const loadLeadInReference = (
  context: LeadInTapContext,
  src: string,
  startSeconds: number,
): Promise<LeadInReference> => {
  if (
    cachedReference?.src === src &&
    cachedReference.startSeconds === startSeconds
  ) {
    return cachedReference.reference;
  }

  const reference = fetch(src)
    .then((response) => response.arrayBuffer())
    .then((encoded) => context.decodeAudioData(encoded))
    .then((decoded) =>
      sliceLeadInReference(
        decoded.getChannelData(0),
        context.sampleRate,
        startSeconds,
      ),
    );
  const entry = { src, startSeconds, reference };

  cachedReference = entry;
  reference.catch(() => {
    if (cachedReference === entry) {
      cachedReference = null;
    }
  });

  return reference;
};
